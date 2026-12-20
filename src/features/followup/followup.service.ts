import { QueryFilter, Types } from "mongoose";
import { completed_leads, COMPLETED_LEADS, ILead, Lead } from "../lead/lead.model";
import { createHttpError, ServiceContext } from "../shared/shared";
import { idInput } from "../shared/shared.validator";
import { FollowUp, IFollowUp, IFollowUpDoc } from "./followup.model";
import { followUpPopulate } from "./followup.populate";
import { createFollowUpInput, getFollowUpsInput, resheduleFollowUpInput, updateFollowUpInput, updateFollowUpStatusInput } from "./followup.validator";
import { createSystemLog } from "../leadlog/leadlog.service";

const findUpdateFollowUp = async (FollowUpId: string, userId: Types.ObjectId): Promise<IFollowUpDoc> => {
    const followup = await FollowUp.findById(FollowUpId);
    if (!followup) throw createHttpError("Follow up not found", 404);

    const followUpLead = await Lead.findOne({ _id: followup.leadId, isDeleted: false }).select("bdeId status");
    if (!followUpLead || String(followUpLead.bdeId) !== String(userId)) throw createHttpError("You are not authorized to access this follow-up", 403);
    if ((COMPLETED_LEADS as readonly string[]).includes(followUpLead.status)) throw createHttpError(`Lead is already ${followUpLead.status.toLowerCase()}`, 409);

    if (followup.status !== "PENDING") throw createHttpError(`Follow up status already ${followup.status}`, 409);
    return followup;
};

export const createFollowUpService = async ({ input: { id, scheduledAt, note, title }, user }: ServiceContext<idInput & createFollowUpInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const lead = await Lead.findOne({ _id: id, isDeleted: false });
    if (!lead || String(lead.bdeId) !== String(user._id)) throw createHttpError("This is not your lead", 403);
    if (COMPLETED_LEADS.includes(lead.status as completed_leads)) throw createHttpError(`Lead is already ${lead.status}`, 403);

    const newFollowUp = new FollowUp({ scheduledAt, note, title, createdBy: user._id, leadId: lead._id });
    await newFollowUp.save();
    await newFollowUp.populate(followUpPopulate);
    await createSystemLog({ leadId: lead._id, action: "FOLLOWUP_CREATED", performedBy: user._id, followUpId: newFollowUp._id });

    return {
        message: "Follow up created successfully",
        newFollowUpData: newFollowUp.toObject()
    };
};

export const readFollowUpsService = async ({ input: { id, page, limit, isOverdue, status }, user }: ServiceContext<idInput & getFollowUpsInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const lead = await Lead.findOne({ _id: id, isDeleted: false });
    if (!lead) throw createHttpError("Lead not found", 404);

    if (user.role === "Manager" && String(lead.managerId) !== String(user._id)) throw createHttpError("This is not your lead.", 403);
    else if (user.role === "BDE" && String(lead.bdeId) !== String(user._id)) throw createHttpError("This is not your lead.", 403);

    const filter: QueryFilter<IFollowUp> = { leadId: lead._id };
    if (status !== undefined) filter.status = status;
    if (isOverdue !== undefined) filter.isOverdue = isOverdue;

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
            totalPage: Math.ceil(followUpsCount / limit)
        },
        followUps
    };
};

export const readTabFollowUpsService = async ({ input: { page, limit, isOverdue, status }, user }: ServiceContext<getFollowUpsInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const filter: QueryFilter<IFollowUp> = {};
    const leadFilter: QueryFilter<ILead> = { isDeleted: false };
    if (user.role === "Manager") leadFilter.managerId = user.id;
    else if (user.role === "BDE") leadFilter.bdeId = user.id;

    if (status !== undefined) filter.status = status;
    if (isOverdue !== undefined) filter.isOverdue = isOverdue;
    
    const leadIds = await Lead.distinct("_id", leadFilter);
    filter.leadId = { $in: leadIds as Types.ObjectId[] };

    const [followUps, followUpsCount] = await Promise.all([
        FollowUp.find(filter).skip((page - 1) * limit).limit(limit).sort({ scheduledAt: 1, _id: 1 }).populate(followUpPopulate).lean(),
        FollowUp.countDocuments(filter)
    ]);

    return {
        message: "Follow ups are ready",
        pagination: {
            page,
            limit,
            followUpsCount,
            totalPage: Math.ceil(followUpsCount / limit)
        },
        followUps
    };
};

export const updateFollowUpStatusService = async ({ input: { id, status }, user }: ServiceContext<idInput & updateFollowUpStatusInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const followup = await findUpdateFollowUp(id, user._id);
    const fromFollowUpStatus = followup.status;
    followup.status = status;
    await followup.save();
    await followup.populate(followUpPopulate);
    await createSystemLog({ leadId: followup.leadId, performedBy: user._id, followUpId: followup._id, action: "FOLLOWUP_STATUS_CHANGED", fromFollowUpStatus, toFollowUpStatus: status });

    return {
        message: "Follow up status updated successfully",
        followUpData: followup.toObject()
    }
};

export const updateFollowUpService = async ({ input: { id, ...updateData }, user }: ServiceContext<idInput & updateFollowUpInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const followup = await findUpdateFollowUp(id, user._id);
    for (const [key, value] of Object.entries(updateData)) {
        if (value !== undefined) followup.set(key, value);
    }

    if (followup.isModified()) {
        await followup.save();
        await createSystemLog({ leadId: followup.leadId, performedBy: user._id, followUpId: followup._id, action: "FOLLOWUP_UPDATED" });
    }
    await followup.populate(followUpPopulate);

    return {
        message: "Follow up updated successfully",
        updatedFollowupData: followup.toObject()
    }
};

export const rescheduleFollowUpService = async ({ input: { id, rescheduledAt }, user }: ServiceContext<idInput & resheduleFollowUpInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const followup = await findUpdateFollowUp(id, user._id);

    followup.scheduledAt = rescheduledAt;
    if (followup.isModified("scheduledAt")) {
        followup.isOverdue = false;
        followup.reminderSentAt = null;
        await followup.save();
        await createSystemLog({ leadId: followup.leadId, performedBy: user._id, followUpId: followup._id, action: "FOLLOWUP_RESCHEDULED" });
    }
    await followup.populate(followUpPopulate);

    return {
        message: "Follow up rescheduled successfully",
        updatedFollowupData: followup.toObject()
    }
};