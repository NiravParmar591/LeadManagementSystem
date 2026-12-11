import mongoose, { QueryFilter } from "mongoose";
import { ILeadLog, LeadLog } from "./leadlog.model";
import { Lead, LeadStatus } from "../lead/lead.model";
import { createHttpError, ServiceContext } from "../shared/shared";
import { createBdeLogInput, getLogsInput } from "./leadlog.validator";
import { idInput } from "../shared/shared.validator";
import { ITask, TaskStatus } from "../tasks/tasks.model";
import { IUser } from "../user/user.model";

type BaseSystemInput = {
    leadId: mongoose.Types.ObjectId;
    note?: string;
};
type systemLogInput = (BaseSystemInput & {
    action: "LEAD_CREATED" | "LEAD_UPDATED";
    performedBy: mongoose.Types.ObjectId;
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
    fromLeadStatus: LeadStatus;
    toLeadStatus: LeadStatus;
}) | (BaseSystemInput & {
    action: "TASK_CREATED" | "TASK_UPDATED";
    performedBy: mongoose.Types.ObjectId;
    taskId: mongoose.Types.ObjectId;
}) | (BaseSystemInput & {
    action: "TASK_DELETED";
    performedBy: mongoose.Types.ObjectId;
}) | (BaseSystemInput & {
    action: "TASK_STATUS_CHANGED";
    performedBy: mongoose.Types.ObjectId;
    fromTaskStatus: TaskStatus;
    toTaskStatus: TaskStatus;
    taskId: mongoose.Types.ObjectId;
});

const logPopulate = [
    { path: "leadId", select: "name" },
    { path: "performedBy", select: "username" },
    { path: "previousAssignee", select: "username" },
    { path: "newAssignee", select: "username" },
    { path: "taskId", select: "title" },
];

type PopulatedLog = Omit<ILeadLog, "performedBy" | "newAssignee" | "taskId"> & {
    performedBy: { username: string } | null;
    newAssignee?: { username: string } | null;
    taskId: { title: string } | null;
};

const buildLogMessage = (log: PopulatedLog): string => {
    if (log.source === "BDE") return log.note ?? "";

    const performedByUserName = log.performedBy?.username ?? "Someone";
    const newAssigneeUserName = log.newAssignee?.username ?? "a user";
    const taskTitle = log.taskId?.title ?? "a task";

    if (log.action === "LEAD_CREATED") return performedByUserName + " created the lead";
    else if (log.action === "LEAD_UPDATED") return performedByUserName + " updated the lead";
    else if (log.action === "MANAGER_ASSIGNED") return performedByUserName + " assigned manager " + newAssigneeUserName;
    else if (log.action === "BDE_ASSIGNED") return performedByUserName + " assigned BDE " + newAssigneeUserName;
    else if (log.action === "STATUS_CHANGED") return performedByUserName + " changed lead status from " + log.fromLeadStatus + " to " + log.toLeadStatus;
    else if (log.action === "TASK_CREATED") return performedByUserName + " created task '" + taskTitle + "'";
    else if (log.action === "TASK_UPDATED") return performedByUserName + " updated task '" + taskTitle + "'";
    else if (log.action === "TASK_STATUS_CHANGED") return performedByUserName + " marked task '" + taskTitle + "' as " + log.toTaskStatus;
    else if (log.action === "TASK_DELETED") return performedByUserName + " deleted task '" + taskTitle + "'";

    return "";
};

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
    await newLeadLog.populate(logPopulate);

    return {
        message: "lead log created successfully",
        newLeadLog: newLeadLog
    }
};

export const getLeadLogService = async ({ input: { id, page, limit, source, sortOrder }, user }: ServiceContext<idInput & getLogsInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const LogLead = await Lead.findById(id);
    if (!LogLead) throw createHttpError("Lead not found", 404);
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