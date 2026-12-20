import { Request, Response, NextFunction } from "express";
import { envConfig } from "../../config/envConfig";
import { createHttpError } from "../shared/shared";
import jwt, { JwtPayload } from "jsonwebtoken";
import User, { Role } from "../user/user.model";

type tokenType = "Refresh" | "Access";
const tokenTypeData: Record<tokenType, { secret: string, read: (req: Request) => string }> = {
    "Refresh": {
        secret: envConfig.REF_JWT_SEC,
        read: (req: Request) => req.cookies["RefreshToken"]
    },
    "Access": {
        secret: envConfig.ACC_JWT_SEC,
        read: (req: Request) => req.headers.authorization?.split(" ")[1] as string
    }
};

// active user still remains to check in authenticate middleware
export const authenticate = (TType: tokenType) => async (req: Request, res: Response, next: NextFunction) => {
    const { secret, read } = tokenTypeData[TType];
    const token = read(req);
    if (!token) return next(createHttpError(`${TType} token not found`, 401));

    const data = jwt.verify(token, secret) as JwtPayload;
    const filter = User.findOne({ _id: data.id, isDeleted: false });
    if (TType === "Refresh") filter.select("+refreshTokenHash");
    const user = await filter;
    if (!user) return next(createHttpError("User not found", 401));

    if (TType === "Refresh") {
        if (!user.refreshTokenHash || !(await user.matchRefToken(token))) {
            if (user.refreshTokenHash) {
                user.refreshTokenHash = null;
                await user.save();
            }
            return next(createHttpError("Invalid Refresh token", 401));
        }
    }

    if (!user.active) throw createHttpError("Your account has been deactivated", 403);

    req.user = user;
    next();
};

export const authorized = (roles: Role[]) => async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return next(createHttpError("Authentication required", 401));
    if (!roles.includes(req.user.role)) return next(createHttpError("You are not authorized to perform this operation", 403));
    next();
};