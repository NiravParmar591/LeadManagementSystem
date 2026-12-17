import { Request, Response, NextFunction } from "express";
import { Service } from "../shared/shared";
import { envConfig } from "../../config/envConfig";

export const authController = <ServiceInputType>(service: Service<ServiceInputType>, statusCode: number = 200) => async (req: Request, res: Response, next: NextFunction) => {
    console.log(req.input);
    const serviceData = await service({ input: req.input as ServiceInputType, user: req.user });
    const { refToken, isLogout, ...responseData } = serviceData;

    if (refToken) {
        res.cookie("RefreshToken", serviceData.refToken, {
            httpOnly: true,
            secure: true,
            sameSite: "strict",
            path: "/auth",
            maxAge: envConfig.COOKIE_MAX_AGE * 24 * 60 * 60 * 1000
        });
    }
    
    if (isLogout) {
        res.clearCookie("RefreshToken", {
            httpOnly: true,
            secure: true,
            sameSite: "strict",
            path: "/auth",
        });
    }

    res.status(statusCode).json({
        success: true,
        ...responseData
    });
};