import mongoose, { Document, Schema } from "mongoose";

export interface ICourse {
    title: string;
    description: string;
    instructor: mongoose.Types.ObjectId;
    category: string;
    schedule?: {
        day: string;
        startTime: string;
        endTime: string;
    };
    learningFormat: "self-paced" | "cohort";
    estimatedHours: number;
    level: "beginner" | "intermediate" | "advanced";
    language: string;
    weeklyEffortHours?: number;
    maxStudents: number;
    enrolledStudents: mongoose.Types.ObjectId[];
    price: number;
    isPaid: boolean;
    lectures: mongoose.Types.ObjectId[];
    status: "draft" | "published" | "archived";
    createdAt: Date;
    updatedAt: Date;
}

const courseSchema = new Schema<ICourse>(
    {
        title: {
            type: String,
            required: true,
            trim: true,
        },
        description: {
            type: String,
            required: true,
        },
        instructor: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        category: {
            type: String,
            required: true,
            trim: true,
        },
        schedule: {
            day: {
                type: String,
            },
            startTime: {
                type: String,
            },
            endTime: {
                type: String,
            },
        },
        learningFormat: {
            type: String,
            enum: ["self-paced", "cohort"],
            default: "self-paced",
        },
        estimatedHours: {
            type: Number,
            default: 1,
            min: 1,
        },
        level: {
            type: String,
            enum: ["beginner", "intermediate", "advanced"],
            default: "beginner",
        },
        language: {
            type: String,
            default: "English",
            trim: true,
        },
        weeklyEffortHours: {
            type: Number,
            min: 1,
        },
        maxStudents: {
            type: Number,
            default: 0,
            min: 0,
        },
        enrolledStudents: [
            {
                type: Schema.Types.ObjectId,
                ref: "User",
            },
        ],
        price: {
            type: Number,
            required: true,
            default: 0,
            min: 0,
        },
        isPaid: {
            type: Boolean,
            default: false,
        },
        lectures: [
            {
                type: Schema.Types.ObjectId,
                ref: "Lecture",
            },
        ],
        status: {
            type: String,
            enum: ["draft", "published", "archived"],
            default: "draft",
        },
    },
    {
        timestamps: true,
    }
);

const Course = mongoose.model<ICourse>("Course", courseSchema);
export default Course;
