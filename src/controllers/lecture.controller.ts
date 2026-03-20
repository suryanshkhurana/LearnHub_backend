import { Request, Response } from "express";
import mongoose from "mongoose";
import Lecture from "../model/lecture.model.js";
import Course from "../model/course.model.js";
import { uploadToCloudinary } from "../utils/cloudinary.js";

// ─── Instructor: Add a lecture to a course ───
export const createLecture = async (req: Request, res: Response) => {
    const { courseId } = req.params;
    const { title, description, order, isPreview } = req.body;
    const videoLocalPath = req.file?.path;

    if (!title || !description || !videoLocalPath || order === undefined) {
        return res.status(400).json({ message: "title, description, video file and order are required" });
    }

    const course = await Course.findById(courseId);
    if (!course) {
        return res.status(404).json({ message: "course not found" });
    }

    if (course.instructor.toString() !== req.user!._id.toString()) {
        return res.status(403).json({ message: "you are not authorized to add lectures to this course" });
    }
    const orderExists = await Lecture.findOne({ course: courseId, order });
    if (orderExists) {
        return res.status(400).json({ message: `a lecture with order ${order} already exists in this course` });
    }

    const videoUrl = await uploadToCloudinary(videoLocalPath, "lecture_videos");
    if (!videoUrl) {
        return res.status(500).json({ message: "error uploading video" });
    }

    const lecture = await Lecture.create({
        title,
        description,
        videoUrl,
        order,
        course: courseId,
        isPreview: isPreview ?? false,
    });

    // Add the lecture reference to the course
    course.lectures.push(lecture._id as mongoose.Types.ObjectId);
    await course.save();

    return res.status(201).json({
        success: true,
        lecture,
        message: "lecture created successfully",
    });
};

// ─── Instructor: Update a lecture ───
export const updateLecture = async (req: Request, res: Response) => {
    try {
        const { courseId, lectureId } = req.params;
        const { title, description, videoUrl, order, isPreview } = req.body;

        const course = await Course.findById(courseId);
        if (!course) {
            return res.status(404).json({ message: "course not found" });
        }

        if (course.instructor.toString() !== req.user!._id.toString()) {
            return res.status(403).json({ message: "you are not authorized to update lectures in this course" });
        }

        const lecture = await Lecture.findOne({ _id: lectureId, course: courseId });
        if (!lecture) {
            return res.status(404).json({ message: "lecture not found" });
        }

        const updates: Record<string, unknown> = {};

        if (title !== undefined) updates.title = title;
        if (description !== undefined) updates.description = description;
        if (videoUrl !== undefined) updates.videoUrl = videoUrl;
        if (order !== undefined) updates.order = Math.max(1, Number(order) || 1);
        if (isPreview !== undefined) updates.isPreview = Boolean(isPreview);

        const updatedLecture = await Lecture.findByIdAndUpdate(
            lectureId,
            { $set: updates },
            {
                new: true,
                runValidators: true,
            }
        );

        return res.status(200).json({
            success: true,
            lecture: updatedLecture,
            message: "lecture updated successfully",
        });
    } catch (error: any) {
        console.error("updateLecture error:", error);
        return res.status(500).json({
            message: error?.message || "failed to update lecture",
        });
    }
};

// ─── Instructor: Delete a lecture ───
export const deleteLecture = async (req: Request, res: Response) => {
    const { courseId, lectureId } = req.params;

    const course = await Course.findById(courseId);
    if (!course) {
        return res.status(404).json({ message: "course not found" });
    }

    if (course.instructor.toString() !== req.user!._id.toString()) {
        return res.status(403).json({ message: "you are not authorized to delete lectures in this course" });
    }

    const lecture = await Lecture.findOne({ _id: lectureId, course: courseId });
    if (!lecture) {
        return res.status(404).json({ message: "lecture not found" });
    }

    await Lecture.findByIdAndDelete(lectureId);

    // Remove the lecture reference from the course
    await Course.findByIdAndUpdate(courseId, {
        $pull: { lectures: lectureId },
    });

    return res.status(200).json({
        success: true,
        message: "lecture deleted successfully",
    });
};

// ─── Enrolled Student / Instructor: Get all lectures for a course ───
export const getCourseLectures = async (req: Request, res: Response) => {
    const { courseId } = req.params;
    const userId = req.user!._id.toString();

    const course = await Course.findById(courseId);
    if (!course) {
        return res.status(404).json({ message: "course not found" });
    }

    const isInstructor = course.instructor.toString() === userId;
    const isEnrolled = course.enrolledStudents.some((id) => id.toString() === userId);

    if (!isInstructor && !isEnrolled) {
        return res.status(403).json({ message: "you must be enrolled in this course to view its lectures" });
    }

    const lectures = await Lecture.find({ course: courseId }).sort({ order: 1 });

    return res.status(200).json({
        success: true,
        count: lectures.length,
        lectures,
        message: "lectures fetched successfully",
    });
};

// ─── Enrolled Student / Instructor: Get a single lecture ───
export const getLectureById = async (req: Request, res: Response) => {
    const { courseId, lectureId } = req.params;
    const userId = req.user!._id.toString();

    const course = await Course.findById(courseId);
    if (!course) {
        return res.status(404).json({ message: "course not found" });
    }

    const isInstructor = course.instructor.toString() === userId;
    const isEnrolled = course.enrolledStudents.some((id) => id.toString() === userId);

    if (!isInstructor && !isEnrolled) {
        return res.status(403).json({ message: "you must be enrolled in this course to view its lectures" });
    }

    const lecture = await Lecture.findOne({ _id: lectureId, course: courseId });
    if (!lecture) {
        return res.status(404).json({ message: "lecture not found" });
    }

    return res.status(200).json({
        success: true,
        lecture,
        message: "lecture fetched successfully",
    });
};

// ─── Instructor: Reorder lectures ───
export const reorderLectures = async (req: Request, res: Response) => {
    const { courseId } = req.params;
    const { lectureOrders } = req.body; // [{ lectureId, order }]

    if (!Array.isArray(lectureOrders) || lectureOrders.length === 0) {
        return res.status(400).json({ message: "lectureOrders array is required" });
    }

    const course = await Course.findById(courseId);
    if (!course) {
        return res.status(404).json({ message: "course not found" });
    }

    if (course.instructor.toString() !== req.user!._id.toString()) {
        return res.status(403).json({ message: "you are not authorized to reorder lectures in this course" });
    }

    const bulkOps = lectureOrders.map(({ lectureId, order }: { lectureId: string; order: number }) => ({
        updateOne: {
            filter: { _id: lectureId, course: courseId },
            update: { $set: { order } },
        },
    }));

    await Lecture.bulkWrite(bulkOps);

    const lectures = await Lecture.find({ course: courseId }).sort({ order: 1 });

    return res.status(200).json({
        success: true,
        lectures,
        message: "lectures reordered successfully",
    });
};
