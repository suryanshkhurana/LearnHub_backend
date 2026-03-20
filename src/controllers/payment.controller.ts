import { Request, Response } from "express";
import crypto from "crypto";
import Course from "../model/course.model.js";
import Payment from "../model/payment.model.js";
import User from "../model/user.model.js";
import razorpayInstance from "../config/razorpay.js";

const isRazorpayConfigured = () =>
    Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

const buildReceiptId = (courseId: string, userId: string) => {
    const coursePart = courseId.slice(-8);
    const userPart = userId.slice(-8);
    const timePart = Date.now().toString(36).slice(-8);
    // Razorpay allows receipt length up to 40 chars.
    return `rcpt_${coursePart}_${userPart}_${timePart}`;
};

// ─── Create Razorpay Order ───
export const createOrder = async (req: Request, res: Response) => {
    try {
        if (!isRazorpayConfigured()) {
            return res.status(500).json({
                message: "Payment gateway is not configured on server",
            });
        }

        const { courseId } = req.params;
        const userId = req.user!._id;

        if (req.user?.role === "instructor") {
            return res.status(403).json({
                message: "Instructors cannot purchase courses",
            });
        }

        const course = await Course.findById(courseId);
        if (!course) {
            return res.status(404).json({ message: "Course not found" });
        }

        if (course.status !== "published") {
            return res.status(400).json({ message: "Course is not available for purchase" });
        }

        if (course.instructor.toString() === userId.toString()) {
            return res.status(403).json({
                message: "Instructors cannot purchase their own courses",
            });
        }

        // Check if already enrolled
        const alreadyEnrolled = course.enrolledStudents.some(
            (id) => id.toString() === userId.toString()
        );
        if (alreadyEnrolled) {
            return res.status(400).json({ message: "You are already enrolled in this course" });
        }

        if (course.maxStudents > 0 && course.enrolledStudents.length >= course.maxStudents) {
            return res.status(400).json({ message: "Course is full" });
        }

        // Free course – enroll directly without payment
        if (!course.isPaid || course.price === 0) {
            return res.status(400).json({
                message: "This is a free course. Use the enroll endpoint directly.",
            });
        }

        // Check for an existing unpaid order for same user + course
        const existingOrder = await Payment.findOne({
            user: userId,
            course: courseId,
            status: "created",
        });
        if (existingOrder) {
            return res.status(200).json({
                success: true,
                order: {
                    id: existingOrder.razorpayOrderId,
                    amount: existingOrder.amount,
                    currency: existingOrder.currency,
                },
                key: process.env.RAZORPAY_KEY_ID,
                message: "Existing order found",
            });
        }

        // Amount in paise (Razorpay expects smallest currency unit)
        const amountInPaise = Math.round(course.price * 100);

        const options = {
            amount: amountInPaise,
            currency: "INR",
            receipt: buildReceiptId(courseId.toString(), userId.toString()),
            notes: {
                courseId: courseId.toString(),
                userId: userId.toString(),
            },
        };

        const order = await razorpayInstance.orders.create(options);

        // Save payment record
        await Payment.create({
            user: userId,
            course: courseId,
            razorpayOrderId: order.id,
            amount: amountInPaise,
            currency: "INR",
            status: "created",
        });

        return res.status(201).json({
            success: true,
            order: {
                id: order.id,
                amount: order.amount,
                currency: order.currency,
            },
            key: process.env.RAZORPAY_KEY_ID,
            message: "Order created successfully",
        });
    } catch (error: unknown) {
        console.error("createOrder error:", error);
        const gatewayError =
            (error as { error?: { description?: string } })?.error?.description ||
            (error as { description?: string })?.description ||
            (error as { message?: string })?.message;

        return res.status(500).json({
            message: gatewayError ? `Unable to create payment order: ${gatewayError}` : "Unable to create payment order",
        });
    }
};

// ─── Verify Payment & Enroll Student ───
export const verifyPayment = async (req: Request, res: Response) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
        const userId = req.user!._id;

        if (req.user?.role === "instructor") {
            return res.status(403).json({
                message: "Instructors cannot purchase courses",
            });
        }

        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            return res.status(400).json({ message: "Missing payment verification fields" });
        }

        // Verify signature
        const expectedSignature = crypto
            .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET as string)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest("hex");

        if (expectedSignature !== razorpay_signature) {
            // Mark payment as failed
            await Payment.findOneAndUpdate(
                { razorpayOrderId: razorpay_order_id, user: userId },
                {
                    status: "failed",
                    failureReason: "Signature mismatch while verifying payment",
                }
            );
            return res.status(400).json({ message: "Payment verification failed - invalid signature" });
        }

        const existingPayment = await Payment.findOne({
            razorpayOrderId: razorpay_order_id,
            user: userId,
        });

        if (!existingPayment) {
            return res.status(404).json({ message: "Payment record not found" });
        }

        if (existingPayment.status === "paid") {
            return res.status(200).json({
                success: true,
                message: "Payment already verified",
                payment: existingPayment,
            });
        }

        // Update payment record
        const payment = await Payment.findByIdAndUpdate(
            existingPayment._id,
            {
                razorpayPaymentId: razorpay_payment_id,
                razorpaySignature: razorpay_signature,
                status: "paid",
                $unset: { failureReason: 1 },
            },
            { new: true }
        );

        if (!payment) {
            return res.status(404).json({ message: "Payment record not found" });
        }

        // Enroll the student in the course
        const course = await Course.findById(payment.course);
        if (!course) {
            return res.status(404).json({ message: "Course not found" });
        }

        if (course.maxStudents > 0 && course.enrolledStudents.length >= course.maxStudents) {
            return res.status(409).json({
                message:
                    "Payment succeeded but course seats are full. Please contact support for refund.",
            });
        }

        const alreadyEnrolled = course.enrolledStudents.some(
            (id) => id.toString() === userId.toString()
        );

        if (!alreadyEnrolled) {
            course.enrolledStudents.push(userId);
            await course.save();

            await User.findByIdAndUpdate(userId, {
                $addToSet: { enrolledCourses: course._id },
            });
        }

        return res.status(200).json({
            success: true,
            message: "Payment verified and enrolled in course successfully",
            payment,
        });
    } catch (error) {
        console.error("verifyPayment error:", error);
        return res.status(500).json({ message: "Unable to verify payment" });
    }
};

// ─── Mark payment attempt as failed/cancelled ───
export const markPaymentFailed = async (req: Request, res: Response) => {
    try {
        const { razorpay_order_id, reason } = req.body as {
            razorpay_order_id?: string;
            reason?: string;
        };
        const userId = req.user!._id;

        if (!razorpay_order_id) {
            return res.status(400).json({ message: "razorpay_order_id is required" });
        }

        const payment = await Payment.findOneAndUpdate(
            {
                razorpayOrderId: razorpay_order_id,
                user: userId,
                status: { $in: ["created", "pending"] },
            },
            {
                status: "failed",
                failureReason: reason || "Checkout was cancelled",
            },
            { new: true }
        );

        if (!payment) {
            return res.status(200).json({
                success: true,
                message: "No pending payment found to mark as failed",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Payment status updated",
            payment,
        });
    } catch (error) {
        console.error("markPaymentFailed error:", error);
        return res.status(500).json({ message: "Unable to update payment status" });
    }
};

// ─── Get payment history for the logged-in user ───
export const getMyPayments = async (req: Request, res: Response) => {
    try {
        const userId = req.user!._id;

        const payments = await Payment.find({ user: userId })
            .populate("course", "title price")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: payments.length,
            payments,
        });
    } catch (error) {
        console.error("getMyPayments error:", error);
        return res.status(500).json({ message: "Unable to fetch payment history" });
    }
};

// ─── Get paid enrollments for instructor's courses ───
export const getInstructorPayments = async (req: Request, res: Response) => {
    try {
        const instructorId = req.user!._id;

        if (req.user?.role !== "instructor") {
            return res.status(403).json({
                message: "Only instructors can access this endpoint",
            });
        }

        const payments = await Payment.find({ status: "paid" })
            .populate({
                path: "course",
                select: "title price instructor",
                match: { instructor: instructorId },
            })
            .populate("user", "name email")
            .sort({ createdAt: -1 });

        const instructorPayments = payments.filter((payment) => Boolean(payment.course));

        const totalRevenue = instructorPayments.reduce((sum, payment) => sum + payment.amount, 0);
        const uniqueStudentIds = new Set(
            instructorPayments.map((payment) => {
                const paymentUser = payment.user as unknown as { _id?: { toString: () => string }; toString: () => string };
                return paymentUser?._id?.toString?.() || paymentUser.toString();
            })
        );

        return res.status(200).json({
            success: true,
            count: instructorPayments.length,
            payments: instructorPayments,
            overview: {
                paidTransactions: instructorPayments.length,
                totalRevenue,
                uniqueStudents: uniqueStudentIds.size,
            },
        });
    } catch (error) {
        console.error("getInstructorPayments error:", error);
        return res.status(500).json({ message: "Unable to fetch instructor payments" });
    }
};

// ─── Get Razorpay Key (public – for client-side checkout) ───
export const getRazorpayKey = async (_req: Request, res: Response) => {
    if (!process.env.RAZORPAY_KEY_ID) {
        return res.status(500).json({
            success: false,
            message: "Payment gateway is not configured",
        });
    }

    return res.status(200).json({
        success: true,
        key: process.env.RAZORPAY_KEY_ID,
    });
};
