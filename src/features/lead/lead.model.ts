import mongoose, { HydratedDocument, Model, Schema } from "mongoose";

export const LEADSTATUS = ["New", "Contacted", "Qualified", "Won", "Lost"] as const;
export const COMPLETED_LEADS = ["Won", "Lost"] as const;
export type LeadStatus = (typeof LEADSTATUS)[number];
export type completed_leads = (typeof COMPLETED_LEADS)[number];

export interface ILead {
    name: string;
    email?: string;
    phone: string;
    company?: string;
    source: string;
    status: LeadStatus;
    notes?: string;

    managerId: mongoose.Types.ObjectId | null;
    bdeId: mongoose.Types.ObjectId | null;
    createdBy: mongoose.Types.ObjectId;
    lastUpdatedBy: mongoose.Types.ObjectId;

    isDeleted: Boolean;
    deletedBy: mongoose.Types.ObjectId | null;
    deletedAt: Date | null;

    createdAt: Date;
    updatedAt: Date;
}

export type ILeadModel = Model<ILead>;
export type ILeadDoc = HydratedDocument<ILead>;

const leadSchema = new Schema<ILead, ILeadModel>({
    name: {
        type: String,
        required: true,
        trim: true,
    },
    email: {
        type: String,
        trim: true,
        lowercase: true,
    },
    phone: {
        type: String,
        required: true,
        trim: true,
    },
    company: {
        type: String,
        trim: true,
    },
    source: {
        type: String,
        required: true,
        trim: true,
    },
    status: {
        type: String,
        enum: LEADSTATUS,
        default: "New",
    },

    isDeleted: {
        type: Boolean,
        default: false
    },
    deletedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },
    deletedAt: {
        type: Date,
        default: null
    },

    managerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },
    bdeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    lastUpdatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    }
}, { timestamps: true, versionKey: false });

export const Lead = mongoose.model<ILead, ILeadModel>("Lead", leadSchema);