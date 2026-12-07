import mongoose, { Schema, Model, HydratedDocument, mongo } from "mongoose";
import { LEADSTATUS } from "../lead/lead.model";

export const SYSTEM_ACTIONS = ["LEAD_CREATED", "MANAGER_ASSIGNED", "BDE_ASSIGNED", "MANAGER_REASSIGNED", "BDE_REASSIGNED", "STATUS_CHANGED"] as const;
export type SystemAction = (typeof SYSTEM_ACTIONS)[number];

export type LogSource = "system" | "BDE";

export interface ILeadLog {
    leadId: mongoose.Types.ObjectId;
    source: LogSource;
    performedBy: mongoose.Types.ObjectId;        // who triggered it

    // system logs
    action?: SystemAction;
    fromStatus?: string;                // STATUS_CHANGED
    toStatus?: string;                  // STATUS_CHANGED
    previousAssignee?: mongoose.Types.ObjectId;  // reassign
    newAssignee?: mongoose.Types.ObjectId;       // assign / reassign

    // bde logs
    note?: string;
    createdAt: Date;
    updatedAt: Date;
}

export type ILeadModel = Model<ILeadLog>;
export type ILeadDoc = HydratedDocument<ILeadLog>;

const leadLogSchema = new Schema<ILeadLog>({
    leadId: { type: mongoose.Types.ObjectId, ref: "Lead", required: true },
    source: { type: String, enum: ["system", "BDE"], required: true },
    performedBy: { type: mongoose.Types.ObjectId, ref: "User", required: function(this: ILeadLog) { return this.source === "BDE" }, default: null },

    action: {
        type: String,
        enum: SYSTEM_ACTIONS,
        required: function (this: ILeadLog) { return this.source === "system"; },
    },
    fromStatus: LEADSTATUS,
    toStatus: LEADSTATUS,
    previousAssignee: { type: mongoose.Types.ObjectId, ref: "User" },
    newAssignee: { type: mongoose.Types.ObjectId, ref: "User" },

    note: {
        type: String,
        trim: true,
        required: function (this: ILeadLog) { return this.source === "BDE"; },
    },
},
    {
        timestamps: true,
        toObject: {
            transform(doc, ret) {
                const obj = ret as Record<string, unknown>;
                delete obj.__v;
                return obj;
            },
        },
    }
);

export const LeadLog = mongoose.model<ILeadLog>("LeadLog", leadLogSchema);