import { QueryFilter } from "mongoose";
import { Lead } from "../lead/lead.model";
import { createHttpError, getSearchRegex, ManagerId, ServiceContext } from "../shared/shared";
import { idInput } from "../shared/shared.validator";
import User, { IUser } from "./user.model";
import { createUserInput, filterGetUserAdminInput, managerIdInput, updateUserInput } from "./user.validator";

// Admin services
export const createUserService = async ({ input: { username, email, password, role, phone } }: ServiceContext<createUserInput>) => {
    const existUser = await User.findOne({
        $or: [
            { username },
            { email },
            { phone }
        ]
    });

    if (existUser) {
        const field = existUser.username === username ? "username" : "email";
        throw createHttpError(`A user with this ${field} already exists`, 409);
    }

    const newUser = new User({ username, email, phone, password, role });
    await newUser.save();

    return {
        message: "User created successfully",
        newUserData: newUser.toObject()
    }
};

export const getUsersService = async ({ input: { page, limit, userRole, search, sortBy, sortOrder, active, managerId }, user }: ServiceContext<filterGetUserAdminInput>) => {
    const filter: QueryFilter<IUser> = { role: { $ne: "Admin" } };

    if (active !== undefined) filter.active = active;
    if (search !== undefined) {
        const regex = getSearchRegex(search);
        filter.$or = [{ username: regex }, { email: regex }, { phone: regex }];
    }

    if (user?.role === "Admin") {
        if (userRole !== undefined) filter["role"] = userRole;
        if (managerId !== undefined) {
            filter.managerId = managerId;
            filter.role = "BDE";
        }
    }
    else if (user?.role === "Manager") {
        filter.managerId = user._id;
        filter.role = "BDE";
    }
    else {
        throw createHttpError("Forbidden", 403);
    }

    const [users, usersCount] = await Promise.all([
        User.find(filter).sort({ [sortBy]: sortOrder === "asc" ? 1 : -1, _id: 1 }).skip((page - 1) * limit).limit(limit).select("-__v").lean(),
        User.countDocuments(filter)
    ]);

    return {
        message: "Users data",
        usersCount,
        page,
        limit,
        totalPages: Math.ceil(usersCount / limit),
        // users: users.map(user => user.toObject())
        users
    };
};

export const getUserService = async ({ input: { id }, user }: ServiceContext<idInput>) => {
    const filter: QueryFilter<IUser> = { _id: id, role: { $ne: "Admin" } };

    if (user?.role === "Manager") {
        filter.managerId = user._id;
        filter.role = "BDE";
    }

    const userData = await User.findOne(filter).populate("managerId", "username").select("-__v").lean();
    if (!userData) throw createHttpError("User not found", 404);

    return {
        message: "User data",
        userData
    }
};

export const updateUserService = async ({ input: { id, role, active }, user }: ServiceContext<updateUserInput & idInput>) => {
    const filter: QueryFilter<IUser> = { _id: id, role: { $ne: "Admin" } };

    if (user?.role === "Manager") {
        if (role !== undefined) throw createHttpError("Managers can't change roles", 403);
        filter.managerId = user._id;
        filter.role = "BDE";
    }
    
    const updateUser = await User.findOne(filter);
    if (!updateUser) throw createHttpError("User not found", 404);

    if (role !== undefined && updateUser.role !== role) updateUser.role = role;
    if (active !== undefined && updateUser.active !== active) {
        updateUser.refreshTokenHash = null;
        updateUser.active = active;
    }

    if (updateUser.isModified()){
        updateUser.lastUpdatedBy = user?._id;
        await updateUser.save();
    }

    return {
        message: "User updated successfully",
        updateUser: updateUser.toObject()
    }
};

// first check the is any working lead available or not before deleteting the user - not completed yet
export const deleteUserService = async ({ input: { id } }: ServiceContext<idInput>) => {
    const deleteUser = await User.findById(id);
    if (!deleteUser) throw createHttpError("User not found", 404);

    await deleteUser.deleteOne();

    return {
        message: "User deleted successfully",
        userId: deleteUser._id
    }
};

export const assignManagerService = async ({ input: { id, managerId }, user }: ServiceContext<idInput & managerIdInput>) => {
    const BDEUser = await User.findById(id);
    if (!BDEUser) throw createHttpError("User not found", 404);
    if (BDEUser.role !== "BDE") throw createHttpError("only a BDE can have a manager", 400);

    const NewManager = await User.findById(managerId);
    if (!NewManager || NewManager.role !== "Manager") throw createHttpError("Manager not found", 404);

    if (String(BDEUser.managerId) !== String(NewManager._id)) {
        await Lead.updateMany({
            bdeId: BDEUser._id, managerId: BDEUser.managerId, status: { $nin: ["Won", "Lost"] }
        }, { $set: { bdeId: null } });
        BDEUser.managerId = NewManager._id;
        BDEUser.lastUpdatedBy = user?._id;
        await BDEUser.save();
    }

    return {
        message: "Manager assigned successfully",
        userData: BDEUser.toObject()
    }
};

// other users - Manager and BDE services
export const getProfileService = async ({ user }: ServiceContext) => {
    return {
        message: "User's profile data",
        userData: user?.toObject()
    }
};