import { IUserDoc } from "../user/user.model";
import crypto from "crypto";
import jwt, { SignOptions } from "jsonwebtoken";
import mongoose from "mongoose";

export type ServiceContext<InputType = void> = ({ input: InputType, user?: IUserDoc });
export type Service<InputType> = (service: ServiceContext<InputType>) => Promise<Record<string, unknown>>;
export type ManagerId = mongoose.Types.ObjectId;
export type BdeId = mongoose.Types.ObjectId;

export class CustomError extends Error {
    constructor(message: string, public statusCode: number) {
        super(message);
    }
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const getSearchRegex: (search: string) => RegExp = (search: string) => new RegExp(escapeRegex(search), "i");

export function createHttpError(message: string, statusCode: number): CustomError {
    const error = new CustomError(message, statusCode);
    error.name = 'HttpError';
    return error;
}

export function genToken(payload: Record<string, unknown>, secret: string, ex: string) {
    return jwt.sign(payload, secret, { expiresIn: ex as SignOptions["expiresIn"] });
}

export function genHash(token: string): string {
    return crypto.createHash("sha256").update(token).digest("hex");
}