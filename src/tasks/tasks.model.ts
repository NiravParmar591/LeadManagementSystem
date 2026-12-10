import mongoose, { HydratedDocument, Schema, Types } from "mongoose";

export enum TASKSTATUS {
    PENDING = "PENDING",
    DONE = "DONE",
    CANCELLED = "CANCELLED",
}

export interface ITask {
    leadId: Types.ObjectId;
    assignedTo: Types.ObjectId; // BDE id
    title: string;
    deadline: Date;
    status: TASKSTATUS;
    createdBy: Types.ObjectId; // manager id
    note?: string;
    createdAt: Date;
    updatedAt: Date;
}

export type ITaskDoc = HydratedDocument<ITask>;

const taskSchema = new Schema<ITask>({
    leadId: {
        type: Schema.Types.ObjectId,
        ref: "Lead",
        required: true
    },
    assignedTo: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 150
    },
    deadline: {
        type: Date,
        required: true
    },
    status: {
        type: String,
        enum: Object.values(TASKSTATUS),
        default: TASKSTATUS.PENDING,
    },
    createdBy: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    note: {
        type: String,
        trim: true,
        maxlength: 500
    }
}, { timestamps: true, versionKey: false });

export const Task = mongoose.model<ITask>("Task", taskSchema);