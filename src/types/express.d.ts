import { Request } from "express";
import { IUserDoc } from "../features/user/user.model";

declare global {
    namespace Express {
        interface Request {
            input?: Record<string, unknown>,
            user?: IUserDoc
        }
    }
}