import { Request,Response } from "express";
import mongoose from "mongoose";
import User from "../model/user.model.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { uploadToCloudinary } from "../utils/cloudinary.js";
import Course from "../model/course.model.js";

interface TokenPayload extends jwt.JwtPayload {
  _id: string;
}

const genenerateAccessAndRefreshTokens = async(userId:string)=>{
    try{
        const user = await User.findById(userId);
        if (!user) {
      throw new Error("User not found");
    }
        const accessToken = user.generateAccessToken();
        const refreshToken = user.generateRefreshToken();

        user.refreshToken = refreshToken;
        await user.save({validateBeforeSave:false});

        return{accessToken,refreshToken};


    }catch(error){
        console.error("Token generation error:", error);
        throw new Error("Error generating tokens");

    }
}

export const registerUser = async(req:Request,res:Response)=>{
    // get user data from request body
    const{name,email,password,role}  = req.body;

    // check if feild is empty
    if(!name || !email || !password){
        return res.status(400).json({message:"all feilds are required"});
    }

    // check if user already exists
    const existedUser = await User.findOne({email});
    if(existedUser){
        return res.status(400).json({message:"user already exists"});
    }
    const user = await User.create({
        name,
        email,
        password,
        role,
        isVerified:true, // set to true for testing purpose, in production it should be false and should be set to true after email verification
    });

    return res.status(201).json({
        success:true,
        user:{
            _id:user._id,
            name:user.name,
            email:user.email,
            role:user.role
        },
        message:"user registered successfully"
    })

}
export const loginUser = async(req:Request,res:Response)=>{
    // get user data from request body
    const{email,password}  = req.body;

    if(!(email && password)){
        return res.status(400).json({message:"email and password are required"});
    }
    // find the user by email
    const user = await User.findOne({email});
    if(!user){
        return res.status(400).json({message:"user does not exist"})

    }
    // check if password is correct
    const isPasswordValid = await user.isPasswordCorrect(password);
    if(!isPasswordValid){
        return res.status(400).json({message:"invalid password"});
    }

    // generate access and refresh tokens
    const {accessToken,refreshToken} = await genenerateAccessAndRefreshTokens(user._id.toString());

    const loggedInUser = await User.findById(user._id).select("-password -refreshToken");
    
    const options ={
        httpOnly:true,
        secure:true,
    }
    return res.status(200).cookie("accessToken",accessToken,options).cookie("refreshToken",refreshToken,options).json({
        success:true,
        user:loggedInUser,
        accessToken,
        refreshToken,
        message:"login successful"
    })




}
export const logoutUser = async(req:Request,res:Response)=>{
    await User.findByIdAndUpdate(
        req.user._id,
        {
            $set:{refreshToken:undefined}
        },
        {
            new:true,
        }
    )
    const options ={
        httpOnly:true,
        secure:true,
    }
    return res.status(200).clearCookie("accessToken",options).clearCookie("refreshToken",options).json({
        success:true,
        message:"logout successful"
    })

}

export const refreshAccessToken = async(req:Request,res:Response)=>{
    const incomingRefreshToken = req.cookies.refreshToken || req.body.refreshToken;

    if(!incomingRefreshToken){
        return res.status(401).json({message:"unauthorized request"});
    }
    try {
        const decodedToken = jwt.verify(incomingRefreshToken,process.env.REFRESH_TOKEN_SECRET as string) as TokenPayload;
    
        const user = await User.findById(decodedToken?._id.toString());
        if(!user){
            return res.status(401).json({message:"inavalid refresh token"});
        }
    
        if(incomingRefreshToken !== user?.refreshToken){
            return res.status(401).json({message:"refresh token is inavalid or used"});
        }
    
        const options ={
            httpOnly:true,
            secure:true
        }
        const {accessToken,refreshToken:newRefreshToken} = await genenerateAccessAndRefreshTokens(user._id.toString());
    
        return res
        .status(200)
        .cookie("accessToken",accessToken,options)
        .cookie("refreshToken",newRefreshToken,options)
        .json({
            success:true,
            accessToken,
            refreshToken:newRefreshToken,
            message:"access token refreshed successfully"
        })
    } catch (error) {
        return res.status(401).json({message:"invalid refresh token"});
        
    }


}

export const changeCurrentPassword = async(req:Request,res:Response)=>{
    const {oldPassword,newPassword} = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
    return res.status(404).json({ message: "User not found" });
    }
    
    const isPasswordCorrect = await user.isPasswordCorrect(oldPassword);
    if(!isPasswordCorrect){
        return res.status(400).json({message:"old password is incorrect"});

    }
    user.password = newPassword;
    await user.save({validateBeforeSave:false});

    return res.status(200).json({
        success:true,
        message:"password changed successfully"
    })


}
export const getCurentUser = async(req:Request,res:Response)=>{
    return res.status(200).json({
        success:true,
        user:req.user,
        message:"current user fetched successfully"
    })
}

export const updateUserProfile = async(req:Request,res:Response)=>{
    const {name,email} = req.body;

    if(!name || !email){
        return res.status(400).json({message:"name and email are required"});
    }

    const user = await User.findByIdAndUpdate(
        req.user._id,
        {
            $set:{name,email}
        },
        {
            new:true,   
        }

    ).select("-password");

    return res.status(200).json({
        success:true,
        user,
        message:"profile updated successfully"
    })

}

export const updateUserAvatar = async(req:Request,res:Response)=>{
    const avatarLocalPath = req.file?.path;
    if(!avatarLocalPath){
        return res.status(400).json({message:"avatar file is required"});
    }
    const avatarURL = await uploadToCloudinary(avatarLocalPath,"user_avatars");
    if(!avatarURL){
        return res.status(500).json({message:"error uploading avatar"});
    }

    const user = await User.findByIdAndUpdate(
        req.user._id,
        {
            $set:{avatar:avatarURL}
        },
        {
            new:true,
        }
    ).select("-password");

    return res.status(200).json({
        success: true,
        user,
        message: "avatar updated successfully",
    });

}

// Get all enrolled courses for the logged-in user
export const getEnrolledCourses = async (req: Request, res: Response) => {
    const user = await User.findById(req.user._id)
        .populate("enrolledCourses") // populates full course documents
        .select("-password -refreshToken");

    if (!user) {
        return res.status(404).json({ message: "User not found" });
    }

    return res.status(200).json({
        success: true,
        enrolledCourses: user.enrolledCourses,
        message: "Enrolled courses fetched successfully",
    });
};


// Enroll the logged-in user in a course
export const enrollInCourse = async (req: Request, res: Response) => {
    const { courseId } = req.params;
    const userId = req.user._id;

    const course = await Course.findById(courseId);
    if (!course) {
        return res.status(404).json({ message: "Course not found" });
    }

    const alreadyEnrolled = course.enrolledStudents.some(
        (id) => id.toString() === userId.toString()
    );
    if (alreadyEnrolled) {
        return res.status(400).json({ message: "Already enrolled in this course" });
    }

    // ✅ Update BOTH documents together
    await Course.findByIdAndUpdate(courseId, {
        $push: { enrolledStudents: userId }
    });

    await User.findByIdAndUpdate(userId, {   // 👈 this part was missing
        $push: { enrolledCourses: courseId }
    });

    return res.status(200).json({
        success: true,
        message: "Enrolled successfully",
    });
};

// Unenroll the logged-in user from a course
export const unenrollFromCourse = async (req: Request, res: Response) => {
    const { courseId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(courseId as string)) {
        return res.status(400).json({ message: "Invalid course ID" });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
        return res.status(404).json({ message: "User not found" });
    }

    const courseIndex = user.enrolledCourses.findIndex(
        (id) => id.toString() === courseId
    );

    if (courseIndex === -1) {
        return res.status(400).json({ message: "Not enrolled in this course" });
    }

    user.enrolledCourses.splice(courseIndex, 1);
    await user.save({ validateBeforeSave: false });

    return res.status(200).json({
        success: true,
        message: "Unenrolled from course successfully",
        enrolledCourses: user.enrolledCourses,
    });
};