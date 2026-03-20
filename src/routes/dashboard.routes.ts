import { Router } from "express";
import {
    getStudentDashboard,
    getInstructorDashboard,
} from "../controllers/dashboard.controller.js";
import { verifyJWT, isInstructor } from "../middleware/auth.middleware.js";

const router = Router();

// Student dashboard — any authenticated user
router.get("/student", verifyJWT, getStudentDashboard);

// Instructor dashboard — only instructors / admins
router.get("/instructor", verifyJWT, isInstructor, getInstructorDashboard);

export default router;
