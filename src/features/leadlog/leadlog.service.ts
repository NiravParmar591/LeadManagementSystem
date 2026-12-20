import mongoose, { QueryFilter } from "mongoose";
import { ILeadLog, LeadLog } from "./leadlog.model";
import { COMPLETED_LEADS, Lead, LeadStatus } from "../lead/lead.model";
import { createHttpError, ServiceContext } from "../shared/shared";
import { createBdeLogInput, getLogsInput } from "./leadlog.validator";
import { idInput } from "../shared/shared.validator";
import { TaskStatus } from "../tasks/tasks.model";
import { FollowUpStatus } from "../followup/followup.model";
import { assertLeadStatus, getActiveLeadOrThrow } from "../lead/lead.helper";

type BaseSystemInput = {
    leadId: mongoose.Types.ObjectId;
    note?: string;
    performedBy: mongoose.Types.ObjectId;
};

type systemLogInput = (BaseSystemInput & {
    action: "LEAD_CREATED" | "LEAD_UPDATED" | "LEAD_DELETED";
}) | (BaseSystemInput & {
    action: "MANAGER_ASSIGNED" | "BDE_ASSIGNED";
    newAssignee: mongoose.Types.ObjectId;
}) | (BaseSystemInput & {
    action: "MANAGER_REASSIGNED" | "BDE_REASSIGNED";
    previousAssignee: mongoose.Types.ObjectId;
    newAssignee: mongoose.Types.ObjectId;
}) | (BaseSystemInput & {
    action: "STATUS_CHANGED";
    fromLeadStatus: LeadStatus;
    toLeadStatus: LeadStatus;
}) | (BaseSystemInput & {
    action: "TASK_CREATED" | "TASK_UPDATED";
    taskId: mongoose.Types.ObjectId;
}) | (BaseSystemInput & {
    action: "TASK_DELETED";
}) | (BaseSystemInput & {
    action: "TASK_STATUS_CHANGED";
    fromTaskStatus: TaskStatus;
    toTaskStatus: TaskStatus;
    taskId: mongoose.Types.ObjectId;
}) | (BaseSystemInput & {
    action: "FOLLOWUP_CREATED" | "FOLLOWUP_UPDATED" | "FOLLOWUP_RESCHEDULED";
    followUpId: mongoose.Types.ObjectId;
}) | (BaseSystemInput & {
    action: "FOLLOWUP_STATUS_CHANGED";
    followUpId: mongoose.Types.ObjectId;
    fromFollowUpStatus: FollowUpStatus;
    toFollowUpStatus: FollowUpStatus;
});

const logPopulate = [
    { path: "leadId", select: "name" },
    { path: "performedBy", select: "username" },
    { path: "previousAssignee", select: "username" },
    { path: "newAssignee", select: "username" },
    { path: "taskId", select: "title" },
    { path: "followUpId", select: "title" },
];

type PopulatedLog = Omit<ILeadLog, "performedBy" | "newAssignee" | "taskId" | "followUpId"> & {
    performedBy: { username: string } | null;
    newAssignee?: { username: string } | null;
    taskId: { title: string } | null;
    followUpId: { title: string } | null;
};

const buildLogMessage = (log: PopulatedLog): string => {
    if (log.source === "BDE") return log.note ?? "";

    const performedByUserName = log.performedBy?.username ?? "Someone";
    const newAssigneeUserName = log.newAssignee?.username ?? "a user";
    const taskTitle = log.taskId?.title ?? log.note ?? "a task";
    const followUpTitle = log.followUpId?.title ?? "a follow up";

    if (log.action === "LEAD_CREATED") return performedByUserName + " created the lead";
    else if (log.action === "LEAD_UPDATED") return performedByUserName + " updated the lead";
    else if (log.action === "LEAD_DELETED") return performedByUserName + " deleted the lead";
    else if (log.action === "MANAGER_ASSIGNED") return performedByUserName + " assigned manager " + newAssigneeUserName;
    else if (log.action === "BDE_ASSIGNED") return performedByUserName + " assigned BDE " + newAssigneeUserName;
    else if (log.action === "MANAGER_REASSIGNED") return performedByUserName + " reassigned manager " + newAssigneeUserName;
    else if (log.action === "BDE_REASSIGNED") return performedByUserName + " reassigned BDE " + newAssigneeUserName;
    else if (log.action === "STATUS_CHANGED") return performedByUserName + " changed lead status from " + log.fromLeadStatus + " to " + log.toLeadStatus;
    else if (log.action === "TASK_CREATED") return performedByUserName + " created task '" + taskTitle + "'";
    else if (log.action === "TASK_UPDATED") return performedByUserName + " updated task '" + taskTitle + "'";
    else if (log.action === "TASK_STATUS_CHANGED") return performedByUserName + " marked task '" + taskTitle + "' as " + log.toTaskStatus;
    else if (log.action === "TASK_DELETED") return performedByUserName + " deleted task '" + taskTitle + "'";
    else if (log.action === "FOLLOWUP_CREATED") return performedByUserName + " created follow up '" + followUpTitle + "'";
    else if (log.action === "FOLLOWUP_UPDATED") return performedByUserName + " updated follow up '" + followUpTitle + "'";
    else if (log.action === "FOLLOWUP_RESCHEDULED") return performedByUserName + " rescheduled follow up '" + followUpTitle + "'";
    else if (log.action === "FOLLOWUP_STATUS_CHANGED") return performedByUserName + " marked follow up '" + followUpTitle + "' as " + log.toFollowUpStatus;

    return "";
};

export const createSystemLog = async (input: systemLogInput) => {
    try {
        const leadLog = new LeadLog({ ...input, source: "system" });
        await leadLog.save();
    } catch (error) {
        console.error(error);
        throw error;
    }
};

export const createBdeLogService = async ({ input: { id, note }, user }: ServiceContext<idInput & createBdeLogInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    // const LogLead = await Lead.findById(id);
    // if (!LogLead) throw createHttpError("Lead not found", 404);
    const LogLead = await getActiveLeadOrThrow(id);
    if (!LogLead.bdeId || String(LogLead.bdeId) !== String(user?._id)) throw createHttpError("This is not your lead", 403);
    assertLeadStatus(LogLead.status);

    const newLeadLog = new LeadLog({ leadId: LogLead._id, source: "BDE", performedBy: user?._id, note });
    await newLeadLog.save();
    await newLeadLog.populate(logPopulate);

    return {
        message: "lead log created successfully",
        newLeadLog: newLeadLog
    }
};

export const getLeadLogService = async ({ input: { id, page, limit, source, sortOrder }, user }: ServiceContext<idInput & getLogsInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const LogLead = await getActiveLeadOrThrow(id);
    if (user.role === "Manager" && (!LogLead.managerId || String(LogLead.managerId) !== String(user?._id))) throw createHttpError("This is not your lead", 403);
    if (user.role === "BDE" && (!LogLead.bdeId || String(LogLead.bdeId) !== String(user?._id))) throw createHttpError("This is not your lead", 403);

    const filter: QueryFilter<ILeadLog> = { leadId: LogLead._id };
    if (source) filter.source = source;

    const [leadLogs, logsCount] = await Promise.all([
        LeadLog.find(filter).skip((page - 1) * limit).limit(limit).sort({ createdAt: sortOrder === "asc" ? 1 : -1, _id: 1 }).populate(logPopulate).lean(),
        LeadLog.countDocuments(filter)
    ]);

    const leadLogsWithMessage = leadLogs.map(lead => ({ ...lead, message: buildLogMessage(lead as unknown as PopulatedLog) }));
    return {
        message: "Fatched lead logs",
        pagination: { page, limit, totalPages: Math.ceil(logsCount / limit), logsCount },
        leadLogs: leadLogsWithMessage
    }
};