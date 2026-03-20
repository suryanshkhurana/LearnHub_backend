import mongoose,{Schema} from "mongoose";

export interface IProgress {
    user: mongoose.Types.ObjectId;
    course: mongoose.Types.ObjectId;
    completedLectures: mongoose.Types.ObjectId[];
    isCompleted: boolean;
    completionPercentage: number;
    createdAt: Date;
    updatedAt: Date;
}

const progressSchema = new Schema<IProgress>({
    user:{
        type: mongoose.Types.ObjectId,
        ref: "User",
        required: true
    },
    course:{
        type: mongoose.Types.ObjectId,
        ref: "Course",
        required: true
    },
    completedLectures:[
        {
            type: mongoose.Types.ObjectId,
            ref: "Lecture"
        }
    ],
    isCompleted:{
        type:Boolean,
        default: false
    },
    completionPercentage:{
        type:Number,
        default: 0,
        min:0,
        max:100 
    },
},{timestamps: true}
);

const Progress = mongoose.model<IProgress>("Progress",progressSchema);
export default Progress;