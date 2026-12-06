import { Request, Response, NextFunction } from "express";
import { CustomError } from "./shared";
import { ZodError } from "zod";
import jwt from "jsonwebtoken";

export const errorHandler = (err: Error, req: Request, res: Response, next: NextFunction) => {
    console.log(err);

    if (err instanceof ZodError) {
        res.status(400).json({
            status: false,
            message: err.issues[0].message
        });
    }

    if (err instanceof jwt.JsonWebTokenError) {
        res.status(401).json({
            status: false,
            message: err.message
        });
    }

    if (err instanceof CustomError) {
        res.status(err.statusCode).json({
            status: false,
            message: err.message
        });
    }

    res.status(500).json({
        status: false,
        message: "Internal server error."
    });
};