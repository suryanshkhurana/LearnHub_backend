import { Router } from "express";
import {
    createLecture,
    updateLecture,
    deleteLecture,
    getCourseLectures,
    getLectureById,
    reorderLectures,
} from "../controllers/lecture.controller.js";
import { verifyJWT, isInstructor } from "../middleware/auth.middleware.js";
import { upload } from "../middleware/multer.middleware.js";

const router = Router({ mergeParams: true }); // mergeParams to access :courseId from parent

// ─── Enrolled student / Instructor routes (require auth) ───
router.get("/", verifyJWT, getCourseLectures);
router.get("/:lectureId", verifyJWT, getLectureById);

// ─── Instructor routes (require auth + instructor role) ───
router.post("/", verifyJWT, isInstructor, upload.single("video"), createLecture);
router.patch("/reorder", verifyJWT, isInstructor, reorderLectures);
router.patch("/:lectureId", verifyJWT, isInstructor, updateLecture);
router.put("/:lectureId", verifyJWT, isInstructor, updateLecture);
router.delete("/:lectureId", verifyJWT, isInstructor, deleteLecture);

export default router;
