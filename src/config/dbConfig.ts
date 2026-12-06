import mongoose from "mongoose";
import { envConfig } from "./envConfig";

export const connectDB = async (): Promise<void> => {
    try {
        await mongoose.connect(envConfig.MONGOOSE_URL);
        console.log("Database connected successfully");
    } catch (error) {
        console.error("Database connection failed:", error);
        process.exit(1);
    }
};