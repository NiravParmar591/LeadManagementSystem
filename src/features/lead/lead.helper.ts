import { createHttpError } from "../shared/shared";
import { COMPLETED_LEADS, Lead, LeadStatus } from "./lead.model";

export const getActiveLeadOrThrow = async (id: string) => {
    const lead = await Lead.findOne({ _id: id, isDeleted: false });
    if (!lead) throw createHttpError("Lead not found", 404);
    return lead;
};

export const assertLeadStatus = (LeadStatus: LeadStatus) => {
    if ((COMPLETED_LEADS as readonly string[]).includes(LeadStatus)) {
        throw createHttpError(`Lead is already ${LeadStatus.toLowerCase()}`, 409);
    }
}