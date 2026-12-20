import mongoose, { HydratedDocument, Model, Schema } from "mongoose";

export const FOLLOWUPSTATUS = ["PENDING", "DONE", "CANCELLED"] as const;
export type FollowUpStatus = (typeof FOLLOWUPSTATUS)[number];

export interface IFollowUp {
    leadId: mongoose.Types.ObjectId
    createdBy: mongoose.Types.ObjectId,
    status: FollowUpStatus;
    scheduledAt: Date;
    title: string;
    note: string;
    reminderSentAt: Date | null;
    isOverdue: boolean;

    createdAt: Date;
    updatedAt: Date;
}

export type IFollowUpModel = Model<IFollowUp>;
export type IFollowUpDoc = HydratedDocument<IFollowUp>;

const followUpSchema = new Schema<IFollowUp>({
    leadId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Lead",
        required: true,
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    status: {
        type: String,
        enum: FOLLOWUPSTATUS,
        default: "PENDING",
    },
    scheduledAt: {
        type: Date,
        required: true,
    },
    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 150
    },
    note: {
        type: String,
        required: true,
        trim: true,
        maxlength: 500,
    },
    reminderSentAt: {
        type: Date,
        default: null,
    },
    isOverdue: {
        type: Boolean,
        default: false
    },
}, { timestamps: true, versionKey: false });

export const FollowUp = mongoose.model<IFollowUp, IFollowUpModel>("FollowUp", followUpSchema);