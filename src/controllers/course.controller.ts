import { Request, Response } from "express";
import mongoose from "mongoose";
import Course from "../model/course.model.js";
import Lecture from "../model/lecture.model.js";
import Payment from "../model/payment.model.js";
import User from "../model/user.model.js";
import Progress from "../model/progress.model.js";

// ─── Instructor: Create a new course ───
export const createCourse = async (req: Request, res: Response) => {
    const {
        title,
        description,
        category,
        maxStudents,
        price,
        isPaid,
        status,
        estimatedHours,
        level,
        language,
        weeklyEffortHours,
    } = req.body;

    if (!title || !description || !category) {
        return res.status(400).json({ message: "title, description and category are required" });
    }

    const normalizedStatus =
        status === "published" || status === "archived" || status === "draft"
            ? status
            : "draft";

    const course = await Course.create({
        title,
        description,
        category,
        learningFormat: "self-paced",
        estimatedHours: Number(estimatedHours) > 0 ? Number(estimatedHours) : 1,
        level: level || "beginner",
        language: (language || "English").trim(),
        ...(Number(weeklyEffortHours) > 0 && { weeklyEffortHours: Number(weeklyEffortHours) }),
        maxStudents: maxStudents !== undefined ? Number(maxStudents) : 0,
        price: isPaid ? (Number(price) || 0) : 0,
        isPaid: !!isPaid,
        instructor: req.user!._id,
        status: normalizedStatus,
    });

    return res.status(201).json({
        success: true,
        course,
        message: "course created successfully",
    });
};

// ─── Instructor: Update a course ───
export const updateCourse = async (req: Request, res: Response) => {
    try {
        const { courseId } = req.params;
        const {
            title,
            description,
            category,
            schedule,
            maxStudents,
            status,
            price,
            isPaid,
            estimatedHours,
            level,
            language,
            weeklyEffortHours,
        } = req.body;

        const course = await Course.findById(courseId);
        if (!course) {
            return res.status(404).json({ message: "course not found" });
        }

        // only the instructor who created the course can update it
        if (course.instructor.toString() !== req.user!._id.toString()) {
            return res.status(403).json({ message: "you are not authorized to update this course" });
        }

        const updates: Record<string, unknown> = {};
        const unsetUpdates: Record<string, 1> = {};

        if (title !== undefined) updates.title = title;
        if (description !== undefined) updates.description = description;
        if (category !== undefined) updates.category = category;
        if (estimatedHours !== undefined) updates.estimatedHours = Math.max(1, Number(estimatedHours) || 1);
        if (level !== undefined) updates.level = level;
        if (language !== undefined) updates.language = String(language).trim();
        if (schedule !== undefined) updates.schedule = schedule;
        if (maxStudents !== undefined) updates.maxStudents = Math.max(0, Number(maxStudents) || 0);
        if (status !== undefined) updates.status = status;

        if (weeklyEffortHours !== undefined) {
            const weekly = Number(weeklyEffortHours) || 0;
            if (weekly > 0) {
                updates.weeklyEffortHours = weekly;
            } else {
                unsetUpdates.weeklyEffortHours = 1;
            }
        }

        if (isPaid !== undefined) {
            updates.isPaid = Boolean(isPaid);
            if (!Boolean(isPaid)) {
                updates.price = 0;
            }
        }

        if (price !== undefined) {
            updates.price = Math.max(0, Number(price) || 0);
        }

        const updateQuery: Record<string, Record<string, unknown>> = {};
        if (Object.keys(updates).length > 0) {
            updateQuery.$set = updates;
        }
        if (Object.keys(unsetUpdates).length > 0) {
            updateQuery.$unset = unsetUpdates;
        }

        const updatedCourse = await Course.findByIdAndUpdate(courseId, updateQuery, {
            new: true,
            runValidators: true,
        });

        return res.status(200).json({
            success: true,
            course: updatedCourse,
            message: "course updated successfully",
        });
    } catch (error: any) {
        console.error("updateCourse error:", error);
        return res.status(500).json({
            message: error?.message || "failed to update course",
        });
    }
};

// ─── Instructor: Delete a course ───
export const deleteCourse = async (req: Request, res: Response) => {
    try {
        const { courseId } = req.params;

        const course = await Course.findById(courseId);
        if (!course) {
            return res.status(404).json({ message: "course not found" });
        }

        if (course.instructor.toString() !== req.user!._id.toString()) {
            return res.status(403).json({ message: "you are not authorized to delete this course" });
        }

        const targetCourseId = course._id;

        const [lectureDeleteResult, progressDeleteResult, paymentDeleteResult, userUpdateResult, courseDeleteResult] =
            await Promise.all([
                Lecture.deleteMany({ course: targetCourseId }),
                Progress.deleteMany({ course: targetCourseId }),
                Payment.deleteMany({ course: targetCourseId }),
                User.updateMany(
                    { enrolledCourses: targetCourseId },
                    { $pull: { enrolledCourses: targetCourseId } }
                ),
                Course.deleteOne({ _id: targetCourseId }),
            ]);

        if (courseDeleteResult.deletedCount !== 1) {
            return res.status(500).json({ message: "failed to delete course" });
        }

        return res.status(200).json({
            success: true,
            message: "course deleted successfully",
            cleanup: {
                lecturesDeleted: lectureDeleteResult.deletedCount,
                progressDeleted: progressDeleteResult.deletedCount,
                paymentsDeleted: paymentDeleteResult.deletedCount,
                usersUpdated: userUpdateResult.modifiedCount,
            },
        });
    } catch (error: any) {
        console.error("deleteCourse error:", error);
        return res.status(500).json({
            message: error?.message || "failed to delete course",
        });
    }
};

// ─── Instructor: Get all courses created by the instructor ───
export const getInstructorCourses = async (req: Request, res: Response) => {
    const courses = await Course.find({ instructor: req.user!._id }).sort({ createdAt: -1 });

    return res.status(200).json({
        success: true,
        count: courses.length,
        courses,
        message: "instructor courses fetched successfully",
    });
};

// ─── Instructor: Get enrolled students and progress for a course ───
export const getCourseStudents = async (req: Request, res: Response) => {
    const { courseId } = req.params;

    const course = await Course.findById(courseId).select("title instructor enrolledStudents lectures");
    if (!course) {
        return res.status(404).json({ message: "course not found" });
    }

    if (course.instructor.toString() !== req.user!._id.toString()) {
        return res.status(403).json({ message: "you are not authorized to view students for this course" });
    }

    const studentIds = course.enrolledStudents.map((id) => id.toString());
    if (studentIds.length === 0) {
        return res.status(200).json({
            success: true,
            courseId,
            courseTitle: course.title,
            totalLectures: course.lectures.length,
            totalStudents: 0,
            students: [],
            message: "no students enrolled in this course yet",
        });
    }

    const [students, progressRecords] = await Promise.all([
        User.find({ _id: { $in: studentIds } })
            .select("name email avatar createdAt")
            .sort({ name: 1 }),
        Progress.find({ course: courseId, user: { $in: studentIds } })
            .select("user completionPercentage isCompleted completedLectures updatedAt"),
    ]);

    const progressMap = new Map(
        progressRecords.map((record) => [record.user.toString(), record])
    );

    const studentsWithProgress = students.map((student) => {
        const progress = progressMap.get(student._id.toString());

        return {
            _id: student._id,
            name: student.name,
            email: student.email,
            avatar: student.avatar,
            completionPercentage: progress?.completionPercentage ?? 0,
            completedLecturesCount: progress?.completedLectures.length ?? 0,
            isCompleted: progress?.isCompleted ?? false,
            lastActiveAt: progress?.updatedAt ?? null,
            joinedAt: student.createdAt,
        };
    });

    return res.status(200).json({
        success: true,
        courseId,
        courseTitle: course.title,
        totalLectures: course.lectures.length,
        totalStudents: studentsWithProgress.length,
        students: studentsWithProgress,
        message: "course students fetched successfully",
    });
};

// ─── Public / Student: Get all published courses ───
export const getAllPublishedCourses = async (req: Request, res: Response) => {
    const { category, search, level, language, page = 1, limit = 10 } = req.query;

    const filter: Record<string, unknown> = { status: "published" };

    if (category) {
        filter.category = category;
    }
    if (search) {
        filter.title = { $regex: search, $options: "i" };
    }
    if (level) {
        filter.level = level;
    }
    if (language) {
        filter.language = language;
    }

    const pageNum = Number(page);
    const limitNum = Number(limit);
    const skip = (pageNum - 1) * limitNum;

    const [courses, total] = await Promise.all([
        Course.find(filter)
            .populate("instructor", "name email avatar")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limitNum),
        Course.countDocuments(filter),
    ]);

    return res.status(200).json({
        success: true,
        count: courses.length,
        total,
        page: pageNum,
        totalPages: Math.ceil(total / limitNum),
        courses,
        message: "courses fetched successfully",
    });
};

// ─── Public / Student: Get single course details ───
export const getCourseById = async (req: Request, res: Response) => {
    const { courseId } = req.params;

    const course = await Course.findById(courseId)
        .populate("instructor", "name email avatar");

    if (!course) {
        return res.status(404).json({ message: "course not found" });
    }

    // Public course detail should only expose preview lectures; full lecture access stays behind lecture routes.
    const previewLectures = await Lecture.find({ course: courseId, isPreview: true })
        .sort({ order: 1 })
        .select("title description videoUrl order isPreview course");

    const courseObj = course.toObject();
    const coursePayload = {
        ...courseObj,
        lectureCount: courseObj.lectures.length,
        lectures: previewLectures,
    };

    return res.status(200).json({
        success: true,
        course: coursePayload,
        message: "course fetched successfully",
    });
};

// ─── Public: Get instructor profile and offered published courses ───
export const getPublicInstructorOverview = async (req: Request, res: Response) => {
    try {
        const rawInstructorId = req.params.instructorId;
        const instructorId = Array.isArray(rawInstructorId)
            ? rawInstructorId[0]
            : rawInstructorId;

        if (!instructorId) {
            return res.status(400).json({ message: "invalid instructor id" });
        }

        if (!mongoose.Types.ObjectId.isValid(instructorId)) {
            return res.status(400).json({ message: "invalid instructor id" });
        }

        const instructor = await User.findOne({
            _id: instructorId,
            role: { $in: ["instructor", "admin"] },
        }).select("name email avatar createdAt");

        if (!instructor) {
            return res.status(404).json({ message: "instructor not found" });
        }

        const courses = await Course.find({
            instructor: instructorId,
            status: "published",
        })
            .select("title description category price isPaid enrolledStudents createdAt")
            .sort({ createdAt: -1 });

        const courseSummaries = courses.map((course) => ({
            _id: course._id,
            title: course.title,
            description: course.description,
            category: course.category,
            price: course.price,
            isPaid: course.isPaid,
            enrolledCount: course.enrolledStudents.length,
            createdAt: course.createdAt,
        }));

        const totalStudents = courseSummaries.reduce(
            (sum, course) => sum + course.enrolledCount,
            0
        );

        return res.status(200).json({
            success: true,
            instructor,
            courses: courseSummaries,
            totalCourses: courseSummaries.length,
            totalStudents,
        });
    } catch (error: any) {
        console.error("getPublicInstructorOverview error:", error);
        return res.status(500).json({
            message: error?.message || "failed to fetch instructor overview",
        });
    }
};

// ─── Student: Enroll in a course ───
export const enrollInCourse = async (req: Request, res: Response) => {
    const { courseId } = req.params;
    const studentId = req.user!._id;

    if (req.user?.role === "instructor") {
        return res.status(403).json({
            message: "instructors cannot enroll in courses",
        });
    }

    const course = await Course.findById(courseId);
    if (!course) {
        return res.status(404).json({ message: "course not found" });
    }

    if (course.status !== "published") {
        return res.status(400).json({ message: "course is not available for enrollment" });
    }

    if (course.instructor.toString() === studentId.toString()) {
        return res.status(403).json({
            message: "instructors cannot enroll in their own courses",
        });
    }

    // Paid courses must go through the payment flow
    if (course.isPaid && course.price > 0) {
        return res.status(402).json({
            message: "This is a paid course. Please complete payment first.",
            price: course.price,
            courseId: course._id,
        });
    }

    if (course.maxStudents > 0 && course.enrolledStudents.length >= course.maxStudents) {
        return res.status(400).json({ message: "course is full" });
    }

    const alreadyEnrolled = course.enrolledStudents.some(
        (id) => id.toString() === studentId.toString()
    );
    if (alreadyEnrolled) {
        return res.status(400).json({ message: "you are already enrolled in this course" });
    }

    course.enrolledStudents.push(studentId);
    await course.save();

    await User.findByIdAndUpdate(studentId, {
        $addToSet: { enrolledCourses: course._id },
    });

    return res.status(200).json({
        success: true,
        course,
        message: "enrolled in course successfully",
    });
};

// ─── Student: Withdraw from a course ───
export const withdrawFromCourse = async (req: Request, res: Response) => {
    const { courseId } = req.params;
    const studentId = req.user!._id;

    const course = await Course.findById(courseId);
    if (!course) {
        return res.status(404).json({ message: "course not found" });
    }

    const enrolledIndex = course.enrolledStudents.findIndex(
        (id) => id.toString() === studentId.toString()
    );
    if (enrolledIndex === -1) {
        return res.status(400).json({ message: "you are not enrolled in this course" });
    }

    const hasSuccessfulPayment = await Payment.exists({
        user: studentId,
        course: course._id,
        status: "paid",
    });

    if (hasSuccessfulPayment) {
        return res.status(403).json({
            message: "paid courses cannot be withdrawn after payment",
        });
    }

    course.enrolledStudents.splice(enrolledIndex, 1);
    await course.save();

    await User.findByIdAndUpdate(studentId, {
        $pull: { enrolledCourses: course._id },
    });

    return res.status(200).json({
        success: true,
        message: "withdrawn from course successfully",
    });
};

// ─── Student: Get enrolled courses ───
export const getEnrolledCourses = async (req: Request, res: Response) => {
    const studentId = req.user!._id;

    const courses = await Course.find({ enrolledStudents: studentId })
        .populate("instructor", "name email avatar")
        .sort({ createdAt: -1 });

    return res.status(200).json({
        success: true,
        count: courses.length,
        courses,
        message: "enrolled courses fetched successfully",
    });
};
