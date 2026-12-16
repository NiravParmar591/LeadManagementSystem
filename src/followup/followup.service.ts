import { QueryFilter, Types } from "mongoose";
import { ILead, Lead } from "../lead/lead.model";
import { createHttpError, ServiceContext } from "../shared/shared";
import { idInput } from "../shared/shared.validator";
import { FollowUp, IFollowUp } from "./followup.model";
import { followUpPopulate } from "./followup.populate";
import { createFollowUpInput, getFollowUpsInput, updateFollowUpStatusInput } from "./followup.validator";

export const createFollowUpService = async ({ input: { id, scheduledAt, note, title }, user }: ServiceContext<idInput & createFollowUpInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const lead = await Lead.findById(id);
    if (!lead) throw createHttpError("Lead not found", 404);

    if (String(lead.bdeId) !== String(user._id)) throw createHttpError("This is not your lead", 403);

    const newFollowUp = new FollowUp({ scheduledAt, note, title, createdBy: user._id, leadId: lead._id });
    await newFollowUp.save();
    await newFollowUp.populate(followUpPopulate);

    return {
        message: "Follow up created successfully",
        newFollowUpDate: newFollowUp.toObject()
    };
};

export const readFollowUpsService = async ({ input: { id, page, limit, isOverdue, status }, user }: ServiceContext<idInput & getFollowUpsInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const lead = await Lead.findById(id);
    if (!lead) throw createHttpError("Lead not found", 404);

    if (user.role === "Manager" && String(lead.managerId) !== String(user._id)) throw createHttpError("This is not your lead.", 403);
    else if (user.role === "BDE" && String(lead.bdeId) !== String(user._id)) throw createHttpError("This is not your lead.", 403);

    const filter: QueryFilter<IFollowUp> = { leadId: lead._id };
    if (status) filter.status = status;
    if (isOverdue) filter.isOverdue = isOverdue;

    const [followUps, followUpsCount] = await Promise.all([
        FollowUp.find(filter).skip((page - 1) * limit).limit(limit).sort({ createdAt: -1, _id: 1 }).populate(followUpPopulate).lean(),
        FollowUp.countDocuments(filter)
    ]);

    return {
        message: "Follow ups are ready",
        pagination: {
            page,
            limit,
            followUpsCount,
            totalPage: (followUpsCount / limit)
        },
        followUps
    };
};

export const readTabFollowUpsService = async ({ input: { page, limit, isOverdue, status }, user }: ServiceContext<getFollowUpsInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const filter: QueryFilter<IFollowUp> = {};
    const leadFilter: QueryFilter<ILead> | null = user.role === "Manager" ? { managerId: user._id } : user.role === "BDE" ? { bdeId: user._id } : null;

    if (status) filter.status = status;
    if (isOverdue) filter.isOverdue = isOverdue;
    if (leadFilter) {
        const leadIds = await Lead.distinct("_id", leadFilter);
        filter.leadId = { $in: leadIds as Types.ObjectId[] };
    }

    const [followUps, followUpsCount] = await Promise.all([
        FollowUp.find(filter).skip((page - 1) * limit).limit(limit).sort({ createdAt: -1, _id: 1 }).populate(followUpPopulate).lean(),
        FollowUp.countDocuments(filter)
    ]);

    return {
        message: "Follow ups are ready",
        pagination: {
            page,
            limit,
            followUpsCount,
            totalPage: (followUpsCount / limit)
        },
        followUps
    };
};

export const updateFollowUpStatusService = async ({ input: { id, status }, user }: ServiceContext<idInput & updateFollowUpStatusInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const followup = await FollowUp.findById(id);
    
    if (!followup) throw createHttpError("Follow up not found", 404);
    if (String(followup.createdBy) !== String(user._id)) throw createHttpError("You are not authorized to access this follow-up", 403);
    if (followup.status !== "PENDING") throw createHttpError(`Follow up status already ${followup.status}`, 409);

    followup.status = status;
    await followup.save();
    await followup.populate(followUpPopulate);

    return {
        message: "Follow up status updated successfully",
        followUpData: followup.toObject()
    }
};