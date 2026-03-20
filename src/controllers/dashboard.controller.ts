import { Request, Response } from "express";
import Course from "../model/course.model.js";
import Progress from "../model/progress.model.js";
import Lecture from "../model/lecture.model.js";

// ─── Student Dashboard ───
export const getStudentDashboard = async (req: Request, res: Response) => {
    try {
        const userId = req.user!._id;

        // Enrolled courses with basic info
        const enrolledCourses = await Course.find({
            enrolledStudents: userId,
        })
            .select(
                "title description category price isPaid lectures status enrolledStudents maxStudents estimatedHours level"
            )
            .populate("instructor", "name email avatar");

        // Progress records for the student
        const progressRecords = await Progress.find({ user: userId }).populate(
            "course",
            "title"
        );

        // Compute stats
        const totalEnrolled = enrolledCourses.length;
        const completedCourses = progressRecords.filter(
            (p) => p.isCompleted
        ).length;
        const inProgressCourses = totalEnrolled - completedCourses;

        const averageCompletion =
            totalEnrolled > 0
                ? Math.round(
                      progressRecords.reduce(
                          (sum, p) => sum + p.completionPercentage,
                          0
                      ) / totalEnrolled
                  )
                : 0;

        const totalLecturesCompleted = progressRecords.reduce(
            (sum, p) => sum + p.completedLectures.length,
            0
        );

        // Category breakdown
        const categoryMap: Record<string, number> = {};
        for (const course of enrolledCourses) {
            categoryMap[course.category] =
                (categoryMap[course.category] || 0) + 1;
        }

        // Per-course progress details
        const courseProgress = progressRecords.map((p) => ({
            course: p.course,
            completionPercentage: p.completionPercentage,
            completedLectures: p.completedLectures.length,
            isCompleted: p.isCompleted,
        }));

        return res.status(200).json({
            success: true,
            data: {
                overview: {
                    totalEnrolled,
                    completedCourses,
                    inProgressCourses,
                    averageCompletion,
                    totalLecturesCompleted,
                },
                categoryBreakdown: categoryMap,
                courseProgress,
                enrolledCourses,
            },
        });
    } catch (error: any) {
        return res.status(500).json({
            success: false,
            message: "Failed to fetch student dashboard",
            error: error.message,
        });
    }
};

// ─── Instructor Dashboard ───
export const getInstructorDashboard = async (req: Request, res: Response) => {
    try {
        const instructorId = req.user!._id;

        // All courses created by the instructor
        const courses = await Course.find({ instructor: instructorId }).select(
            "title category price enrolledStudents lectures status createdAt"
        );

        const courseIds = courses.map((c) => c._id);

        // Total unique enrolled students across all courses
        const allStudentIds = new Set<string>();
        let totalEnrollments = 0;
        for (const course of courses) {
            totalEnrollments += course.enrolledStudents.length;
            course.enrolledStudents.forEach((s) =>
                allStudentIds.add(s.toString())
            );
        }

        // Total lectures across all courses
        const totalLectures = await Lecture.countDocuments({
            course: { $in: courseIds },
        });

        // Revenue estimate (price × enrollments per course)
        const totalRevenue = courses.reduce(
            (sum, c) => sum + c.price * c.enrolledStudents.length,
            0
        );

        // Course status breakdown
        const statusBreakdown = {
            draft: courses.filter((c) => c.status === "draft").length,
            published: courses.filter((c) => c.status === "published").length,
            archived: courses.filter((c) => c.status === "archived").length,
        };

        // Progress stats — how students are performing
        const progressRecords = await Progress.find({
            course: { $in: courseIds },
        });

        const studentsCompleted = progressRecords.filter(
            (p) => p.isCompleted
        ).length;
        const avgStudentCompletion =
            progressRecords.length > 0
                ? Math.round(
                      progressRecords.reduce(
                          (sum, p) => sum + p.completionPercentage,
                          0
                      ) / progressRecords.length
                  )
                : 0;

        // Per-course summary
        const courseSummaries = courses.map((c) => {
            const courseProgressRecords = progressRecords.filter(
                (p) => p.course.toString() === c._id.toString()
            );
            const avgCompletion =
                courseProgressRecords.length > 0
                    ? Math.round(
                          courseProgressRecords.reduce(
                              (s, p) => s + p.completionPercentage,
                              0
                          ) / courseProgressRecords.length
                      )
                    : 0;

            return {
                _id: c._id,
                title: c.title,
                category: c.category,
                status: c.status,
                enrolledCount: c.enrolledStudents.length,
                lectureCount: c.lectures.length,
                price: c.price,
                revenue: c.price * c.enrolledStudents.length,
                avgStudentCompletion: avgCompletion,
                createdAt: c.createdAt,
            };
        });

        // Category breakdown
        const categoryMap: Record<string, number> = {};
        for (const course of courses) {
            categoryMap[course.category] =
                (categoryMap[course.category] || 0) + 1;
        }

        return res.status(200).json({
            success: true,
            data: {
                overview: {
                    totalCourses: courses.length,
                    totalEnrollments,
                    uniqueStudents: allStudentIds.size,
                    totalLectures,
                    totalRevenue,
                    studentsCompleted,
                    avgStudentCompletion,
                },
                statusBreakdown,
                categoryBreakdown: categoryMap,
                courseSummaries,
            },
        });
    } catch (error: any) {
        return res.status(500).json({
            success: false,
            message: "Failed to fetch instructor dashboard",
            error: error.message,
        });
    }
};
