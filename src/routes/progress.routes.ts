import { Router } from "express";
import { verifyJWT } from "../middleware/auth.middleware.js";
import {
    markedLecturesCompleted,
    markLectureIncomplete,
    getCourseProgress,
    getAllProgress,
} from "../controllers/progress.controller.js";

const router = Router();

router.get("/", verifyJWT, getAllProgress);
router.get("/:courseId", verifyJWT, getCourseProgress);
router.post("/:courseId/lectures/:lectureId/complete", verifyJWT, markedLecturesCompleted);
router.post("/:courseId/lectures/:lectureId/incomplete", verifyJWT, markLectureIncomplete);

export default router;