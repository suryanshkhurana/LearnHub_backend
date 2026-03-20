import { Router } from "express";
import {loginUser,refreshAccessToken,logoutUser, registerUser,changeCurrentPassword,getCurentUser,updateUserAvatar,updateUserProfile, unenrollFromCourse,enrollInCourse,getEnrolledCourses} from "../controllers/user.controller.js";
import { verifyJWT } from "../middleware/auth.middleware.js";
import { upload } from "../middleware/multer.middleware.js";

const router = Router();

router.route('/register').post(registerUser);
router.route('/login').post(loginUser);

// secured route
router.route("/logout").post(verifyJWT,logoutUser);
router.route("/refresh-token").post(refreshAccessToken);

router.get("/current-user", verifyJWT, getCurentUser);
router.patch("/change-password", verifyJWT, changeCurrentPassword);
router.put("/change-password", verifyJWT, changeCurrentPassword);
router.post("/change-password", verifyJWT, changeCurrentPassword);
router.patch("/update-profile", verifyJWT, updateUserProfile);
router.put("/update-profile", verifyJWT, updateUserProfile);
router.post("/update-profile", verifyJWT, updateUserProfile);
router.patch("/update-avatar", verifyJWT, upload.single("avatar"), updateUserAvatar);
router.put("/update-avatar", verifyJWT, upload.single("avatar"), updateUserAvatar);
router.post("/update-avatar", verifyJWT, upload.single("avatar"), updateUserAvatar);

router.get("/enrolled-courses", verifyJWT, getEnrolledCourses);
router.post("/enroll/:courseId", verifyJWT, enrollInCourse);
router.delete("/unenroll/:courseId", verifyJWT, unenrollFromCourse);




export default router;