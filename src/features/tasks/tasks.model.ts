import mongoose, { HydratedDocument, Schema, Types } from "mongoose";

// export enum TASKSTATUS {
//     PENDING = "PENDING",
//     DONE = "DONE",
//     CANCELLED = "CANCELLED",
// };

export const TASK_STATUSES = ["PENDING", "DONE", "CANCELLED"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export interface ITask {
    leadId: mongoose.Types.ObjectId;
    assignedTo: mongoose.Types.ObjectId; // BDE id
    title: string;
    deadline: Date;
    status: TaskStatus;
    createdBy: mongoose.Types.ObjectId; // manager id
    note?: string;
    isOverdue: boolean;
    reminderSent: boolean;
    createdAt: Date;
    updatedAt: Date;
};

export type ITaskDoc = HydratedDocument<ITask>;

const taskSchema = new Schema<ITask>({
    leadId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Lead",
        required: true
    },
    assignedTo: {
        type: mongoose.Schema.Types.ObjectId,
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
        enum: TASK_STATUSES,
        default: "PENDING",
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    note: {
        type: String,
        trim: true,
        maxlength: 500
    },
    isOverdue: {
        type: Boolean,
        default: false
    },
    reminderSent: {
        type: Boolean,
        default: false
    }
}, { timestamps: true, versionKey: false });

export const Task = mongoose.model<ITask>("Task", taskSchema);