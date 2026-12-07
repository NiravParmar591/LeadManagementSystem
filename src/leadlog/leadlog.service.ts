import mongoose from "mongoose";
import { LeadLog } from "./leadlog.model";
import { Lead, LeadStatus } from "../lead/lead.model";
import { createHttpError, ServiceContext } from "../shared/shared";
import { createBdeLogInput } from "./leadlog.validator";
import { idInput } from "../shared/shared.validator";

type BaseSystemInput = {
    leadId: mongoose.Types.ObjectId;
    note?: string;
};
type systemLogInput = (BaseSystemInput & {
    action: "LEAD_CREATED" | "LEAD_UPDATED";
    performedBy: mongoose.Types.ObjectId | null;
}) | (BaseSystemInput & {
    action: "MANAGER_ASSIGNED" | "BDE_ASSIGNED";
    performedBy: mongoose.Types.ObjectId;
    newAssignee: mongoose.Types.ObjectId;
}) | (BaseSystemInput & {
    action: "MANAGER_REASSIGNED" | "BDE_REASSIGNED";
    performedBy: mongoose.Types.ObjectId;
    previousAssignee: mongoose.Types.ObjectId;
    newAssignee: mongoose.Types.ObjectId;
}) | (BaseSystemInput & {
    action: "STATUS_CHANGED";
    performedBy: mongoose.Types.ObjectId;
    fromStatus: LeadStatus;
    toStatus: LeadStatus;
});

export const createSystemLog = async (input: systemLogInput) => {
    try {
        const leadLog = new LeadLog({ ...input, source: "system" });
        await leadLog.save();
        console.log(leadLog);
    } catch (error) {
        console.error(error);
        throw error;
    }
};

export const createBdeLogService = async ({ input: { id, note }, user }: ServiceContext<idInput & createBdeLogInput>) => {
    const LogLead = await Lead.findById(id);
    if (!LogLead) throw createHttpError("Lead not found", 404);
    if (!LogLead.bdeId || String(LogLead.bdeId) !== String(user?._id)) throw createHttpError("This is not your lead", 403);

    const newLeadLog = new LeadLog({ leadId: LogLead._id, source: "BDE", performedBy: user?._id, note });
    await newLeadLog.save();

    return {
        message: "lead log created successfully",
        newLeadLog: newLeadLog.toObject()
    }
};