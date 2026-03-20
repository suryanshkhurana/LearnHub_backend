import { Router } from "express";
import {
    createOrder,
    verifyPayment,
    markPaymentFailed,
    getMyPayments,
    getInstructorPayments,
    getRazorpayKey,
} from "../controllers/payment.controller.js";
import { verifyJWT } from "../middleware/auth.middleware.js";

const router = Router();

// Public – returns Razorpay key_id for client checkout
router.get("/key", getRazorpayKey);

// Authenticated routes
router.post("/order/:courseId", verifyJWT, createOrder);
router.post("/verify", verifyJWT, verifyPayment);
router.post("/failure", verifyJWT, markPaymentFailed);
router.get("/my-payments", verifyJWT, getMyPayments);
router.get("/instructor-payments", verifyJWT, getInstructorPayments);

export default router;
