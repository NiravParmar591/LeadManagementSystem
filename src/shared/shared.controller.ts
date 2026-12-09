import { Request, Response } from "express";
import { Service } from "./shared";

export const centralController = <ServiceInputType>(service: Service<ServiceInputType>, statusCode: number = 200) => async (req: Request, res: Response) => {
    console.log("controller");
    const serviceData = await service({ input: req.input as ServiceInputType, user: req.user });

    res.status(statusCode).json({
        success: true,
        ...serviceData
    });
};