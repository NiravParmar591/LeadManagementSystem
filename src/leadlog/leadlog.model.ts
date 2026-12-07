import mongoose, { Schema, Model, HydratedDocument } from "mongoose";
import { LEADSTATUS } from "../lead/lead.model";

export const SYSTEM_ACTIONS = ["LEAD_CREATED", "LEAD_UPDATED", "MANAGER_ASSIGNED", "BDE_ASSIGNED", "MANAGER_REASSIGNED", "BDE_REASSIGNED", "STATUS_CHANGED"] as const;
export type SystemAction = (typeof SYSTEM_ACTIONS)[number];

export type LogSource = "system" | "BDE";

export interface ILeadLog {
    leadId: mongoose.Types.ObjectId;
    source: LogSource;
    performedBy: mongoose.Types.ObjectId | null;        // who triggered it

    // system logs
    action?: SystemAction;
    fromStatus?: string;                // STATUS_CHANGED
    toStatus?: string;                  // STATUS_CHANGED
    previousAssignee?: mongoose.Types.ObjectId;  // reassign
    newAssignee?: mongoose.Types.ObjectId;       // assign / reassign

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
    performedBy: { type: mongoose.Types.ObjectId, ref: "User", required: function (this: ILeadLog) { return this.source === "BDE" }, default: null },

    action: {
        type: String,
        enum: SYSTEM_ACTIONS,
        required: function (this: ILeadLog) { return this.source === "system"; },
    },
    fromStatus: { type: String, enum: LEADSTATUS },
    toStatus: { type: String, enum: LEADSTATUS },
    previousAssignee: { type: mongoose.Types.ObjectId, ref: "User" },
    newAssignee: { type: mongoose.Types.ObjectId, ref: "User" },

    note: {
        type: String,
        trim: true,
        required: function (this: ILeadLog) { return this.source === "BDE"; },
    },
},
    { timestamps: true, versionKey: false }
);

export const LeadLog = mongoose.model<ILeadLog>("LeadLog", leadLogSchema);