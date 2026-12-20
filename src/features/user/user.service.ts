import { QueryFilter, Types } from "mongoose";
import { COMPLETED_LEADS, ILead, Lead } from "../lead/lead.model";
import { createHttpError, getSearchRegex, ServiceContext } from "../shared/shared";
import { idInput } from "../shared/shared.validator";
import User, { IUser } from "./user.model";
import { createUserInput, deleteUserInput, filterGetUserAdminInput, managerIdInput, updateProfileInput, updateUserInput } from "./user.validator";
import { userPopulate } from "./user.populate";
import { leadPopulate } from "../lead/lead.populate";
import { ITask, Task } from "../tasks/tasks.model";
import { taskPopulate } from "../tasks/tasks.populate";

const buildDashboard = async (leadFilter: QueryFilter<ILead>, taskFilter: QueryFilter<ITask>, leadsCount: Record<string, QueryFilter<ILead>>, usersCount: Record<string, QueryFilter<IUser>>, managerId: Types.ObjectId | null = null) => {
    const leadsKeys = Object.keys(leadsCount);
    const usersKeys = Object.keys(usersCount);

    const [leadResults, userResults, recentLeads, recentTasks, manager] = await Promise.all([
        Promise.all(leadsKeys.map(k => Lead.countDocuments(leadsCount[k]))),
        Promise.all(usersKeys.map(k => User.countDocuments(usersCount[k]))),
        Lead.find(leadFilter).sort({ createdAt: -1, _id: 1 }).limit(10).populate(leadPopulate).lean(),
        Task.find(taskFilter).sort({ createdAt: -1, _id: 1 }).limit(10).populate(taskPopulate).lean(),
        managerId ? User.findOne({ _id: managerId, isDeleted: false }).select("username email").lean() : null
    ]);

    return {
        summary: {
            ...Object.fromEntries(leadsKeys.map((k, i) => [k, leadResults[i]])),
            ...Object.fromEntries(usersKeys.map((k, i) => [k, userResults[i]]))
        },
        recentLeads,
        recentTasks,
        ...(managerId && { manager })
    };
}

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
        const field = existUser.username === username ? "username" : existUser.email === email ? "email" : "phone";
        throw createHttpError(`A user with this ${field} already exists`, 409);
    }

    const newUser = new User({ username, email, phone, password, role });
    await newUser.save();
    await newUser.populate(userPopulate);

    return {
        message: "User created successfully",
        newUserData: newUser
    }
};

export const getUsersService = async ({ input: { page, limit, userRole, search, sortBy, sortOrder, active, managerId }, user }: ServiceContext<filterGetUserAdminInput>) => {
    const filter: QueryFilter<IUser> = { role: { $ne: "Admin" }, isDeleted: false };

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

    if (active !== undefined) filter.active = active;
    if (search !== undefined) {
        const regex = getSearchRegex(search);
        filter.$or = [{ username: regex }, { email: regex }, { phone: regex }];
    }

    const [users, usersCount] = await Promise.all([
        User.find(filter).sort({ [sortBy]: sortOrder === "asc" ? 1 : -1, _id: 1 }).skip((page - 1) * limit).limit(limit).populate(userPopulate).lean(),
        User.countDocuments(filter)
    ]);

    return {
        message: "Users data",
        pagination: { usersCount, page, limit, totalPages: Math.ceil(usersCount / limit) },
        users
    };
};

export const getUserService = async ({ input: { id }, user }: ServiceContext<idInput>) => {
    const filter: QueryFilter<IUser> = { _id: id, role: { $ne: "Admin" }, isDeleted: false };

    if (user?.role === "Manager") {
        filter.managerId = user._id;
        filter.role = "BDE";
    }

    const userData = await User.findOne(filter).populate(userPopulate).lean();
    if (!userData) throw createHttpError("User not found", 404);

    return {
        message: "User data",
        userData
    }
};

export const updateUserService = async ({ input: { id, role, active }, user }: ServiceContext<updateUserInput & idInput>) => {
    const filter: QueryFilter<IUser> = { _id: id, role: { $ne: "Admin" }, isDeleted: false };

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

    if (updateUser.isModified()) {
        updateUser.lastUpdatedBy = user?._id;
        await updateUser.save();
    }
    await updateUser.populate(userPopulate);

    return {
        message: "User updated successfully",
        updateUser: updateUser
    };
};

export const updateProfileService = async ({ input: { ...updateProfileDate }, user }: ServiceContext<updateProfileInput>) => {
    for (const [key, value] of Object.entries(updateProfileDate)) {
        if (key !== undefined) user?.set(key, value);
    }

    if (user?.isModified()) {
        await user.save();
    }

    await user?.populate(userPopulate);
    return {
        message: "Profile updated successfully",
        updatedProfile: user
    };
};

export const deleteUserService = async ({ input: { id, reassignToId } }: ServiceContext<idInput & deleteUserInput>) => {
    const deleteUser = await User.findOne({ _id: id, isDeleted: false });
    if (!deleteUser) throw createHttpError("User not found", 404);
    if (deleteUser.role === "Admin") throw createHttpError("Admin can't be deleted", 403);

    const isReassignToIdNeeded = deleteUser.role === "Manager"
        ? (await Lead.countDocuments({ managerId: deleteUser._id, isDeleted: false, status: { $nin: COMPLETED_LEADS } })) > 0 ||
        (await User.countDocuments({ managerId: deleteUser._id, isDeleted: false, role: "BDE" })) > 0
        : deleteUser.role === "BDE"
            ? (await Lead.countDocuments({ bdeId: deleteUser._id, isDeleted: false, status: { $nin: COMPLETED_LEADS } })) > 0
            : false;

    if (isReassignToIdNeeded) {
        if (!reassignToId) {
            throw createHttpError("reassignToId is required, this user has active leads/BDEs", 400);
        }

        const target = await User.findOne({
            _id: reassignToId,
            role: deleteUser.role,
            isDeleted: false,
            ...(deleteUser.role === "BDE" && { managerId: deleteUser.managerId })
        });

        if (!target || target._id.equals(deleteUser._id)) {
            throw createHttpError("Invalid reassign target", 400);
        }

        if (deleteUser.role === "BDE") {
            await Lead.updateMany({
                bdeId: deleteUser._id, isDeleted: false, status: { $nin: COMPLETED_LEADS }
            }, { $set: { bdeId: target._id } });
        }
        else if (deleteUser.role === "Manager") {
            await Lead.updateMany({
                managerId: deleteUser._id, isDeleted: false, status: { $nin: COMPLETED_LEADS }
            }, { $set: { managerId: target._id } });
            await User.updateMany({
                managerId: deleteUser._id, isDeleted: false, role: "BDE"
            }, { $set: { managerId: target._id } });
        }
    }

    deleteUser.refreshTokenHash = null;
    deleteUser.isDeleted = true;
    deleteUser.deletedAt = new Date();
    await deleteUser.save();

    return {
        message: "User deleted successfully"
    };
};

export const assignManagerService = async ({ input: { id, managerId }, user }: ServiceContext<idInput & managerIdInput>) => {
    const BDEUser = await User.findOne({ _id: id, isDeleted: false });
    if (!BDEUser) throw createHttpError("User not found", 404);
    if (BDEUser.role !== "BDE") throw createHttpError("only a BDE can have a manager", 400);

    const NewManager = await User.findOne({ _id: managerId, isDeleted: false });
    if (!NewManager || NewManager.role !== "Manager") throw createHttpError("Manager not found", 404);

    if (String(BDEUser.managerId) !== String(NewManager._id)) {
        await Lead.updateMany({
            bdeId: BDEUser._id, managerId: BDEUser.managerId, isDeleted: false, status: { $nin: ["Won", "Lost"] }
        }, { $set: { bdeId: null } });
        BDEUser.managerId = NewManager._id;
        BDEUser.lastUpdatedBy = user?._id;
        await BDEUser.save();
    }
    await BDEUser.populate(userPopulate);

    return {
        message: "Manager assigned successfully",
        userData: BDEUser
    }
};

// other users - Manager and BDE services
export const getProfileService = async ({ user }: ServiceContext) => {
    await user?.populate(userPopulate);
    return {
        message: "User's profile data",
        userData: user
    }
};

export const dashbordService = async ({ user }: ServiceContext) => {
    let data = {};

    if (user?.role === "Admin") {
        const leadIds = await Lead.find({ isDeleted: false }).distinct("_id");
        data = await buildDashboard(
            { isDeleted: false },
            { leadId: { $in: leadIds } },
            {
                "totalLeads": { isDeleted: false },
                "wonLeads": { status: "Won", isDeleted: false },
                "lostLeads": { status: "Lost", isDeleted: false },
                "unassignedLeads": { $or: [{ managerId: null }, { bdeId: null }], isDeleted: false }
            },
            {
                "totalManagers": { role: "Manager", isDeleted: false },
                "totalBDEs": { role: "BDE", isDeleted: false }
            }
        );
    }
    else if (user?.role === "Manager") {
        const managerId = { managerId: user._id };
        const leadIds = await Lead.find({ managerId: user._id, isDeleted: false }).distinct("_id");
        data = await buildDashboard(
            { ...managerId, isDeleted: false },
            { leadId: { $in: leadIds } },
            {
                "totalLeads": { ...managerId, isDeleted: false },
                "wonLeads": { ...managerId, isDeleted: false, status: "Won" },
                "lostLeads": { ...managerId, isDeleted: false, status: "Lost" },
                "unassignedLeads": { ...managerId, isDeleted: false, bdeId: null }
            },
            {
                "totalBDEs": { ...managerId, role: "BDE", isDeleted: false }
            }
        );
    }
    else if (user?.role === "BDE") {
        const bdeId = { bdeId: user._id };
        const leadIds = await Lead.find({ bdeId: user._id, isDeleted: false }).distinct("_id");
        data = await buildDashboard(
            { managerId: user.managerId, ...bdeId, isDeleted: false },
            { assignedTo: user._id, leadId: { $in: leadIds } },
            {
                "totalLeads": { ...bdeId, isDeleted: false },
                "wonLeads": { ...bdeId, isDeleted: false, status: "Won" },
                "lostLeads": { ...bdeId, isDeleted: false, status: "Lost" },
                "qualifiedLeads": { ...bdeId, isDeleted: false, status: "Qualified" },
                "contactedLeads": { ...bdeId, isDeleted: false, status: "Contacted" },
                "newLeads": { ...bdeId, isDeleted: false, status: "New" },
            },
            {},
            user.managerId as Types.ObjectId
        );
    }
    else {
        throw createHttpError("Unauthorized role", 4011);
    }

    return {
        message: "Fatched user's dashboard data",
        ...data
    }
};