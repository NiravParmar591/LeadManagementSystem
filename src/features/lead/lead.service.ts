import mongoose, { QueryFilter } from "mongoose";
import { createHttpError, getSearchRegex, ServiceContext } from "../shared/shared";
import { idInput } from "../shared/shared.validator";
import User from "../user/user.model";
import { COMPLETED_LEADS, ILead, Lead, LeadStatus } from "./lead.model";
import { assignLeadInput, createLeadInput, GetLeadInput, UpdateLeadInput, UpdateLeadStatusInput } from "./lead.validator";
import { createSystemLog } from "../leadlog/leadlog.service";
import { leadPopulate } from "./lead.populate";

const allowedLeadStatus: Record<LeadStatus, LeadStatus[]> = {
    "New": ["Contacted", "Lost"],
    "Contacted": ["Qualified", "Lost"],
    "Qualified": ["Won", "Lost"],
    "Won": [],
    "Lost": []
};

const getActiveLeadForUpdate = async (id: string) => {
    const lead = await Lead.findOne({ _id: id, isDeleted: false });
    if (!lead) throw createHttpError("Lead not found", 404);
    if ((COMPLETED_LEADS as readonly string[]).includes(lead.status)) {
        throw createHttpError(`Lead is already ${lead.status.toLowerCase()}, so it can't be changed`, 409);
    }
    return lead;
};

export const createLeadService = async ({ input: { name, email, phone, company, source }, user }: ServiceContext<createLeadInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const or: Record<string, unknown>[] = [{ phone }];
    if (email) or.push({ email });

    const existLead = await Lead.findOne({ $or: or });
    if (existLead) throw createHttpError("Lead already exists.", 409);

    let managerId: null | string = null;
    let bdeId: null | string = null;

    if (user.role === "Manager") {
        managerId = String(user._id);
    }
    else if (user.role === "BDE") {
        managerId = user.managerId ? String(user.managerId) : null;
        bdeId = String(user._id);
    }

    const newLead = new Lead({ name, email, phone, company, source, createdBy: user._id, managerId, bdeId });
    await newLead.save();
    await newLead.populate(leadPopulate);
    await createSystemLog({ leadId: newLead._id, action: "LEAD_CREATED", performedBy: user._id });

    return {
        message: "New lead created successfully",
        newLeadData: newLead
    };
};

export const readLeadsService = async ({ input: { page, limit, search, source, status, sortBy, sortOrder, managerId, bdeId }, user }: ServiceContext<GetLeadInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const filter: QueryFilter<ILead> = { isDeleted: false };

    if (user.role === "Admin") {
        if (managerId) {
            filter.managerId = managerId;
            delete filter.bdeId;
        }
        if (bdeId) {
            filter.bdeId = bdeId;
            delete filter.managerId;
        }
    }
    else if (user.role === "Manager") {
        filter.managerId = user._id;
    }
    else if (user.role === "BDE") {
        filter.bdeId = user._id;
    }
    else {
        throw createHttpError("Forbidden", 403);
    }

    if (search) {
        const regex = getSearchRegex(search);
        filter.$or = [{ name: regex }, { email: regex }, { phone: regex }, { company: regex }];
    }
    if (source) filter.source = getSearchRegex(source);
    if (status) filter.status = status;

    const [leads, leadsCount] = await Promise.all([
        Lead.find(filter).sort({ [sortBy as string]: (sortOrder === "asc" ? 1 : -1), _id: 1 }).skip((page - 1) * limit).limit(limit).populate(leadPopulate).lean(),
        Lead.countDocuments(filter)
    ]);

    return {
        message: "fetched leads",
        pagination: { page, limit, leadsCount, totalPages: Math.ceil(leadsCount / limit) },
        leadsData: leads
    };
};

export const readLeadService = async ({ input: { id }, user }: ServiceContext<idInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const filter: QueryFilter<ILead> = { _id: id, isDeleted: false };
    if (user.role === "Manager") filter.managerId = String(user._id);
    else if (user.role === "BDE") filter.bdeId = String(user._id);

    const lead = await Lead.findOne(filter).populate(leadPopulate).lean();
    if (!lead) throw createHttpError("Lead not found", 404);

    return {
        message: "fetched lead",
        leadData: lead
    };
};

export const assignLeadService = async ({ input: { id, managerId, bdeId }, user }: ServiceContext<idInput & assignLeadInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const assignLead = await getActiveLeadForUpdate(id);

    if (user.role === "Admin") {
        if (!managerId) throw createHttpError("Admin can only assign manager", 400);
        const manager = await User.findOne({ _id: managerId, role: "Manager" });
        if (!manager) throw createHttpError("Manager not found", 404);

        if (String(manager._id) !== String(assignLead.managerId)) {
            const beforeUpdateManagerId = assignLead.managerId;

            assignLead.managerId = manager._id;
            assignLead.bdeId = null;
            await assignLead.save();

            await createSystemLog(
                beforeUpdateManagerId
                    ? { leadId: assignLead._id, action: "MANAGER_REASSIGNED", performedBy: user._id, previousAssignee: beforeUpdateManagerId, newAssignee: manager._id }
                    : { leadId: assignLead._id, action: "MANAGER_ASSIGNED", performedBy: user._id, newAssignee: manager._id }
            );
        }
    }

    if (user.role === "Manager") {
        if (!bdeId) throw createHttpError("Manager can only assign BDE", 400);
        if (String(user._id) !== String(assignLead.managerId)) throw createHttpError("This is not your lead", 403);

        const bde = await User.findOne({ _id: bdeId, managerId: user._id, role: "BDE" });
        if (!bde) throw createHttpError("BDE not found", 404);

        if (String(bde._id) !== String(assignLead.bdeId)) {
            const beforeUpdateBDEId = assignLead.bdeId;

            assignLead.bdeId = bde._id;
            await assignLead.save();

            await createSystemLog(
                beforeUpdateBDEId
                    ? { leadId: assignLead._id, action: "BDE_REASSIGNED", performedBy: user._id, previousAssignee: beforeUpdateBDEId, newAssignee: bde._id }
                    : { leadId: assignLead._id, action: "BDE_ASSIGNED", performedBy: user._id, newAssignee: bde._id }
            );
        }
    }

    await assignLead.populate(leadPopulate);
    return {
        message: "Lead successfully assigned",
        leadData: assignLead
    }
};

export const deleteLeadService = async ({ input: { id }, user }: ServiceContext<idInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const deleteLead = await getActiveLeadForUpdate(id);

    const isAdmin = user.role === "Admin";
    const isOwnerManager = user.role === "Manager" && String(deleteLead.managerId) === String(user._id);
    if (!isAdmin && !isOwnerManager) throw createHttpError("You are not authorized to delete this lead", 403);

    deleteLead.isDeleted = true;
    deleteLead.deletedBy = user._id;
    deleteLead.deletedAt = new Date();
    deleteLead.lastUpdatedBy = user._id;
    await deleteLead.save();

    await createSystemLog({ leadId: deleteLead._id, action: "LEAD_DELETED", performedBy: user._id });

    return { message: "Lead deleted successfully" };
};

export const updateLeadService = async ({ input: { id, ...updateData }, user }: ServiceContext<idInput & UpdateLeadInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const updateLead = await getActiveLeadForUpdate(id);

    if (user.role === "Manager" && String(updateLead.managerId) !== String(user._id)) throw createHttpError("This is not your lead", 403);
    else if (user.role === "BDE" && String(updateLead.bdeId) !== String(user._id)) throw createHttpError("This is not your lead", 403);

    const or = [];
    if (updateData.email) or.push({ email: updateData.email });
    if (updateData.phone) or.push({ phone: updateData.phone });
    if (or.length > 0 && (await Lead.exists({ _id: { $ne: id }, $or: or }))) throw createHttpError("Lead already exists with this email or phone", 409);

    for (const [key, value] of Object.entries(updateData)) {
        if (value !== undefined) updateLead.set(key, value);
    }

    if (updateLead.isModified()) {
        updateLead.lastUpdatedBy = user._id;
        await updateLead.save();
        await createSystemLog({ leadId: updateLead._id, action: "LEAD_UPDATED", performedBy: user._id });
    }

    await updateLead.populate(leadPopulate);
    return {
        message: "Lead updated successfully",
        updatedLeadData: updateLead
    }
};

export const updateLeadStatusService = async ({ input: { id, status }, user }: ServiceContext<idInput & UpdateLeadStatusInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const statusLead = await getActiveLeadForUpdate(id);

    if (user.role !== "BDE") throw createHttpError("A lead status only changed by BDE", 403);
    if (!statusLead.bdeId || String(statusLead.bdeId) !== String(user._id)) throw createHttpError("This is not your lead", 403);
    if (statusLead.status === status) throw createHttpError(`Lead status already ${statusLead.status}`, 400);
    if (!allowedLeadStatus[statusLead.status].includes(status)) throw createHttpError(`Cannot move from ${statusLead.status} to ${status}`, 400);

    const fromLeadStatus = statusLead.status;
    statusLead.status = status;
    await statusLead.save();
    await statusLead.populate(leadPopulate);
    await createSystemLog({ leadId: statusLead._id, action: "STATUS_CHANGED", performedBy: user._id, fromLeadStatus, toLeadStatus: status });

    return {
        message: "Lead status updated successfully",
        updatedLeadData: statusLead.toObject()
    };
};