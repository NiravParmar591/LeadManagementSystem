import { createHttpError } from "../features/shared/shared";
import dotenv from "dotenv";
dotenv.config();

interface envConfig {
    PORT: number;
    ACC_JWT_SEC: string;
    REF_JWT_SEC: string;
    ACC_JWT_SEC_EX: string;
    REF_JWT_SEC_EX: string;
    COOKIE_MAX_AGE: number;
    MONGOOSE_URL: string;
    ADMIN_USERNAME: string;
    ADMIN_EMAIL: string;
    ADMIN_PASSWORD: string;
    ADMIN_PHONE: string;
    FRONTEND_URL: string;
}

function genEnv(key: keyof envConfig) {
    if (process.env[key] === undefined) {
        throw createHttpError(`${key} requried as environment variable`, 400);
    }
    return process.env[key];
}

export const envConfig: envConfig = {
    PORT: Number(genEnv("PORT")),
    ACC_JWT_SEC: genEnv("ACC_JWT_SEC"),
    REF_JWT_SEC: genEnv("REF_JWT_SEC"),
    ACC_JWT_SEC_EX: genEnv("ACC_JWT_SEC_EX"),
    REF_JWT_SEC_EX: genEnv("REF_JWT_SEC_EX"),
    COOKIE_MAX_AGE: Number(genEnv("COOKIE_MAX_AGE")),
    MONGOOSE_URL: genEnv("MONGOOSE_URL"),
    ADMIN_USERNAME: genEnv("ADMIN_USERNAME"),
    ADMIN_EMAIL: genEnv("ADMIN_EMAIL"),
    ADMIN_PASSWORD: genEnv("ADMIN_PASSWORD"),
    ADMIN_PHONE: genEnv("ADMIN_PHONE"),
    FRONTEND_URL: genEnv("FRONTEND_URL")
};