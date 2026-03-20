import { Router } from "express";
import {
    createCourse,
    updateCourse,
    deleteCourse,
    getInstructorCourses,
    getAllPublishedCourses,
    getCourseById,
    getPublicInstructorOverview,
    enrollInCourse,
    withdrawFromCourse,
    getEnrolledCourses,
    getCourseStudents,
} from "../controllers/course.controller.js";
import { verifyJWT,isInstructor } from "../middleware/auth.middleware.js";

const router = Router();

// ─── Public routes ───
router.get("/published", getAllPublishedCourses);
router.get("/instructor/:instructorId/overview", getPublicInstructorOverview);

// ─── Instructor routes (require auth) ───
router.post("/", verifyJWT, isInstructor, createCourse);
router.get("/instructor/my-courses", verifyJWT, isInstructor, getInstructorCourses);

// ─── Student routes (require auth) ───
router.get("/student/enrolled", verifyJWT, getEnrolledCourses);
router.get("/:courseId/students", verifyJWT, isInstructor, getCourseStudents);

// ─── Routes with dynamic :courseId (must come after static paths) ───
router.get("/:courseId", getCourseById);
router.patch("/:courseId", verifyJWT, isInstructor, updateCourse);
router.put("/:courseId", verifyJWT, isInstructor, updateCourse);
router.delete("/:courseId", verifyJWT, isInstructor, deleteCourse);
router.post("/:courseId/enroll", verifyJWT, enrollInCourse);
router.post("/:courseId/withdraw", verifyJWT, withdrawFromCourse);

export default router;
