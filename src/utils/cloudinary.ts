import dotenv from "dotenv";
dotenv.config();

import {v2 as cloudinary} from 'cloudinary';
import fs from 'fs';

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
})

export const uploadToCloudinary = async (localfilePath:string,folder:string):Promise<string>=>{
    try {

        if(!localfilePath){
            throw new Error("file path is required");   
        }
        const response = await cloudinary.uploader.upload(localfilePath,{
            folder: folder,
            resource_type:"auto"
        })

         if (fs.existsSync(localfilePath)) {
            fs.unlinkSync(localfilePath);
        }
        console.log("file uploaded to cloudinary successfully",response.url);
        return response.url;

    } catch (error) {
        if (localfilePath && fs.existsSync(localfilePath)) {
            fs.unlinkSync(localfilePath); // cleanup temp file if upload fails
        }
        console.error("Error uploading to Cloudinary:", error);
        throw error;
    }
}