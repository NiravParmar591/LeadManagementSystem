import mongoose, { Schema, Model, HydratedDocument } from "mongoose";
import { LeadStatus, LEADSTATUS } from "../lead/lead.model";
import { TASK_STATUSES, TaskStatus } from "../tasks/tasks.model";

export const SYSTEM_ACTIONS = [
    "LEAD_CREATED", "LEAD_UPDATED", "MANAGER_ASSIGNED", "BDE_ASSIGNED", "MANAGER_REASSIGNED", "BDE_REASSIGNED", "STATUS_CHANGED",
    "TASK_CREATED", "TASK_UPDATED", "TASK_STATUS_CHANGED", "TASK_DELETED",
] as const;
export type SystemAction = (typeof SYSTEM_ACTIONS)[number];

export type LogSource = "system" | "BDE";

export interface ILeadLog {
    leadId: mongoose.Types.ObjectId;
    source: LogSource;
    performedBy: mongoose.Types.ObjectId;        // who triggered it

    // system logs
    action?: SystemAction;

    // Lead
    fromLeadStatus?: LeadStatus;                // STATUS_CHANGED
    toLeadStatus?: LeadStatus;                  // STATUS_CHANGED
    previousAssignee?: mongoose.Types.ObjectId;  // reassign
    newAssignee?: mongoose.Types.ObjectId;       // assign / reassign

    // Task
    fromTaskStatus: TaskStatus;
    toTaskStatus: TaskStatus;
    taskId: mongoose.Types.ObjectId;

    // bde logs
    note?: string;
    createdAt?: Date;
    updatedAt?: Date;
}

export type ILeadLogModel = Model<ILeadLog>;
export type ILeadLogDoc = HydratedDocument<ILeadLog>;

const leadLogSchema = new Schema<ILeadLog, ILeadLogModel>({
    leadId: { type: mongoose.Types.ObjectId, ref: "Lead", required: true },
    source: { type: String, enum: ["system", "BDE"], required: true },
    // performedBy should be requried: true for each thing
    performedBy: { type: mongoose.Types.ObjectId, ref: "User", required: true, default: null },

    action: {
        type: String,
        enum: SYSTEM_ACTIONS,
        required: function (this: ILeadLog) { return this.source === "system"; },
    },

    // Lead
    fromLeadStatus: { type: String, enum: LEADSTATUS },
    toLeadStatus: { type: String, enum: LEADSTATUS },
    previousAssignee: { type: mongoose.Types.ObjectId, ref: "User" },
    newAssignee: { type: mongoose.Types.ObjectId, ref: "User" },

    // Task
    taskId: { type: mongoose.Types.ObjectId, ref: "Task", required: function (this: ILeadLog) { return this.action?.startsWith("TASK_") ?? false; } },
    fromTaskStatus: { type: String, enum: TASK_STATUSES },
    toTaskStatus: { type: String, enum: TASK_STATUSES },

    note: {
        type: String,
        trim: true,
        required: function (this: ILeadLog) { return this.source === "BDE"; },
    },
},
    { timestamps: true, versionKey: false }
);

export const LeadLog = mongoose.model<ILeadLog>("LeadLog", leadLogSchema);