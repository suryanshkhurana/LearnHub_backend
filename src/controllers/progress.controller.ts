import { Request, Response } from "express";
import Progress from "../model/progress.model.js";
import Course from "../model/course.model.js";
import Lecture from "../model/lecture.model.js";

// mark completed lectures
export const markedLecturesCompleted = async (req: Request, res: Response) => {
    try {
        const { courseId, lectureId } = req.params;
        const userId = req.user!._id;

        // check if course exists or not
        const course = await Course.findById(courseId);
        if (!course) {
            return res.status(404).json({ message: "course you're looking for does not exist" });
        }

        // check if the student is enrolled in that course or not
        const isEnrolled = course.enrolledStudents.some(
            (id) => id.toString() === userId.toString()
        );
        if (!isEnrolled) {
            return res.status(400).json({ message: "you are not enrolled in this course" });
        }

        // check if lecture exists in that course (fixed: use findOne instead of findById with filter object)
        const lecture = await Lecture.findOne({ _id: lectureId, course: courseId });
        if (!lecture) {
            return res.status(404).json({ message: "lecture does not exist in the enrolled course" });
        }

        // get total lectures in the course
        const totalLectures = await Lecture.countDocuments({ course: courseId });

        // find or create progress document
        let progress = await Progress.findOne({ user: userId, course: courseId });
        if (!progress) {
            progress = await Progress.create({
                user: userId,
                course: courseId,
                completedLectures: [],
            });
        }

        // check if lecture already marked as completed
        const alreadyCompleted = progress.completedLectures.some(
            (id) => id.toString() === lectureId.toString()
        );
        if (alreadyCompleted) {
            return res.status(400).json({ message: "lecture already marked as completed" });
        }

        // add lecture to the completed lectures array
        progress.completedLectures.push(lecture._id);

        // calculate completion percentage
        progress.completionPercentage = Math.round(
            (progress.completedLectures.length / totalLectures) * 100
        );

        // mark course as completed if all lectures are done
        if (progress.completedLectures.length === totalLectures) {
            progress.isCompleted = true;
        }

        await progress.save();

        return res.status(200).json({
            success: true,
            progress,
            message: "lecture marked as completed",  // fixed: was incorrectly saying "all lectures are completed"
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
};

// mark a lecture as incomplete
export const markLectureIncomplete = async (req: Request, res: Response) => {
    try {
        const { courseId, lectureId } = req.params;
        const userId = req.user!._id;

        // check if course exists (added missing validation)
        const course = await Course.findById(courseId);
        if (!course) {
            return res.status(404).json({ message: "course you're looking for does not exist" });
        }

        // check if the student is enrolled (added missing validation)
        const isEnrolled = course.enrolledStudents.some(
            (id) => id.toString() === userId.toString()
        );
        if (!isEnrolled) {
            return res.status(400).json({ message: "you are not enrolled in this course" });
        }

        // check if lecture exists in that course (added missing validation)
        const lecture = await Lecture.findOne({ _id: lectureId, course: courseId });
        if (!lecture) {
            return res.status(404).json({ message: "lecture does not exist in the enrolled course" });
        }

        const totalLectures = await Lecture.countDocuments({ course: courseId });

        const progress = await Progress.findOne({ user: userId, course: courseId });
        if (!progress) {
            return res.status(404).json({ message: "progress not found" });
        }

        // remove lecture from completedLectures
        progress.completedLectures = progress.completedLectures.filter(
            (id) => id.toString() !== lectureId
        );

        // recalculate percentage
        progress.completionPercentage = Math.round(
            (progress.completedLectures.length / totalLectures) * 100
        );

        progress.isCompleted = false;

        await progress.save();

        return res.status(200).json({
            success: true,
            progress,
            message: "lecture marked as incomplete",
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
};

// get progress for a course of a user
export const getCourseProgress = async (req: Request, res: Response) => {
    try {
        const { courseId } = req.params;
        const userId = req.user!._id;

        const progress = await Progress.findOne({ user: userId, course: courseId }).populate(
            "completedLectures",
            "title order"
        );

        if (!progress) {
            return res.status(200).json({
                success: true,
                progress: {
                    completedLectures: [],
                    completionPercentage: 0,
                    isCompleted: false,
                },
                message: "no progress found for this course",
            });
        }

        return res.status(200).json({
            success: true,
            progress,
            message: "progress fetched successfully",
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
};

// get all progress of a user across all enrolled courses
export const getAllProgress = async (req: Request, res: Response) => {
    try {
        const userId = req.user!._id;

        const allProgress = await Progress.find({ user: userId })
            .populate("course", "title")
            .select("course completionPercentage isCompleted completedLectures");

        return res.status(200).json({
            success: true,
            count: allProgress.length,
            allProgress,
            message: "all progress fetched successfully",
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
};