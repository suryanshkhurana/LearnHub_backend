import mongoose, { Document, Schema } from "mongoose";

export interface ILecture {
    title: string;
    description: string;
    videoUrl: string;
    order: number;
    course: mongoose.Types.ObjectId;
    isPreview: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const lectureSchema = new Schema<ILecture>(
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
        videoUrl: {
            type: String,
            required: true,
        },
        order: {
            type: Number,
            required: true,
        },
        course: {
            type: Schema.Types.ObjectId,
            ref: "Course",
            required: true,
        },
        isPreview: {
            type: Boolean,
            default: false,
        },
    },
    {
        timestamps: true,
    }
);

// compound index so order is unique within a course


const Lecture = mongoose.model<ILecture>("Lecture", lectureSchema);
export default Lecture;
