import mongoose, {Mongoose, Document,Schema } from "mongoose";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

export interface IUser{
    name:string;
    email:string;
    password:string;
    role:"student" | "instructor" | "admin";
    avatar:string;
    isVerified:boolean;
    createdAt:Date;
    updatedAt:Date; 
    refreshToken:string;
    enrolledCourses: mongoose.Types.ObjectId[];

}

export interface IUserMethods {
  isPasswordCorrect(password: string): Promise<boolean>;
  generateAccessToken(): string;
  generateRefreshToken(): string;
}

type UserModel = mongoose.Model<IUser, {}, IUserMethods>;

const userSchema = new Schema<IUser, UserModel, IUserMethods>({
    name:{
        type:String,
        required:true,
        
    },
    email:{
        type:String,
        required:true,
        unique:true
    },
    password:{
        type:String,
        required:true
    },
    role:{
        type:String,
        enum:["student","instructor","admin"],
        default:"student"
    },
    avatar:{
        type:String
    },
    isVerified:{
        type:Boolean,
        default:false
    },
    refreshToken: {
        type: String,
    },
    enrolledCourses: {
    type: [{ type: Schema.Types.ObjectId, ref: "Course" }],
    default: [],
}
},{
    timestamps:true
})

userSchema.pre("save",async function(next){
    if(!this.isModified("password"))return;
    this.password = await bcrypt.hash(this.password,10)
    
})
userSchema.methods.isPasswordCorrect = async function (password:string):Promise<boolean>{
    return await bcrypt.compare(password,this.password);
}

userSchema.methods.generateAccessToken = function():string{
    const options: jwt.SignOptions = {
        expiresIn: process.env.ACCESS_TOKEN_EXPIRY as jwt.SignOptions["expiresIn"],
    };
    return jwt.sign({  
        _id:this._id,
        name:this.name

    },
    process.env.ACCESS_TOKEN_SECRET!,
    options
)
}

userSchema.methods.generateRefreshToken = function():string{
    const options: jwt.SignOptions = {
        expiresIn: process.env.REFRESH_TOKEN_EXPIRY as jwt.SignOptions["expiresIn"],
    };
    return jwt.sign({  
        _id:this._id,
        

    },
    process.env.REFRESH_TOKEN_SECRET!,
    options
)
}

const User = mongoose.model<IUser, UserModel>("User",userSchema);
export default User;


