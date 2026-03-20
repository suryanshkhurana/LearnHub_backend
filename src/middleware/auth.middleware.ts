import {Request,Response,NextFunction} from "express";
import Jwt  from "jsonwebtoken";
import User from "../model/user.model.js";


interface TokenPayload extends Jwt.JwtPayload {
  _id: string;
}
export const verifyJWT = async(req:Request,res:Response,next:NextFunction)=>{
    try {
        const token = req.cookies?.accessToken || req.header("Authorization")?.replace("Bearer ","");
        if(!token){
            return res.status(401).json({message:"Unauthorized request"});
        }
    
        const decodedToken = Jwt.verify(token,process.env.ACCESS_TOKEN_SECRET as string) as TokenPayload;
    
        const user = await User.findById(decodedToken._id).select("-password -refreshToken");
        if(!user){
            return res.status(401).json({message:"Invalid access token"});
        }
        
        req.user = user;
        next();
    } catch (error) {
        return res.status(401).json({message:"Invalid access token"});
    }
    
}

export const isInstructor = (req: Request, res: Response, next: NextFunction) => {
    if (req.user?.role !== "instructor" && req.user?.role !== "admin") {
        return res.status(403).json({ message: "Only instructors can perform this action" });
    }
    next();
};