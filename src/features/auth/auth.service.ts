import { envConfig } from "../../config/envConfig";
import { createHttpError, genToken, ServiceContext, genHash } from "../shared/shared";

import User from "../user/user.model";
import { loginInput } from "./auth.validator";

export const loginService = async ({ input: { email, password } }: ServiceContext<loginInput>) => {
    const existUser = await User.findOne({ email, isDeleted: false }).select("+password");
    if (!existUser || !(await existUser.checkPassword(password))) throw createHttpError("Invalid email or password", 401);
    if (!existUser.active) throw createHttpError("Your account has been deactivated", 403);

    const accToken = genToken({
        id: existUser._id,
        email: existUser.email,
        role: existUser.role
    }, envConfig.ACC_JWT_SEC, envConfig.ACC_JWT_SEC_EX);

    const refToken = genToken({
        id: existUser._id,
        email: existUser.email
    }, envConfig.REF_JWT_SEC, envConfig.REF_JWT_SEC_EX);

    existUser.refreshTokenHash = genHash(refToken);
    await existUser.save();

    return {
        message: "Login successfull",
        token: accToken,
        userData: existUser.toObject(),
        refToken
    }
};

export const refreshService = async ({ user }: ServiceContext) => {
    if (!user) throw createHttpError("Invalid or expired refresh token", 401);

    const accToken = genToken({
        id: user._id,
        email: user.email,
        role: user.role
    }, envConfig.ACC_JWT_SEC, envConfig.ACC_JWT_SEC_EX);

    const refToken = genToken({
        id: user._id,
        email: user.email
    }, envConfig.REF_JWT_SEC, envConfig.REF_JWT_SEC_EX);

    user.refreshTokenHash = genHash(refToken);
    await user.save();

    return {
        message: "Accesss token generated",
        refToken,
        token: accToken
    }
};

export const logoutService = async ({ user }: ServiceContext) => {
    if (!user) throw createHttpError("User is not authenticated", 401);

    if (user.refreshTokenHash) {
        user.refreshTokenHash = null;
        await user.save();
    }

    return {
        message: "User logout successfully",
        isLogout: true
    }
};