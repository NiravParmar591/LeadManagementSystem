import mongoose, { HydratedDocument, Model, Schema } from "mongoose";

export const LEADSTATUS = ["New", "Contacted", "Qualified", "Won", "Lost"];
export type LeadStatus = (typeof LEADSTATUS)[number];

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

    createdAt: Date;
    updatedAt: Date;
}

export type LeadModel = Model<ILead>;

export type LeadDoc = HydratedDocument<ILead>;

const leadSchema = new Schema<ILead, LeadModel>({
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
    notes: {
        type: String,
        trim: true,
    },

    managerId: {
        type: mongoose.Types.ObjectId,
        ref: "User",
        default: null
    },
    bdeId: {
        type: mongoose.Types.ObjectId,
        ref: "User",
        default: null
    },
    createdBy: {
        type: mongoose.Types.ObjectId,
        ref: "User",
        required: true,
    },
    lastUpdatedBy: {
        type: mongoose.Types.ObjectId,
        ref: "User",
        default: null
    }
}, {
    timestamps: true,
    toObject: {
        transform(doc, ret) {
            const obj = ret as Record<string, unknown>;
            delete obj.__v;
            return obj;
        },
    }
});

export const Lead = mongoose.model<ILead, LeadModel>("Lead", leadSchema);