import { Schema, model, type InferSchemaType } from "mongoose";

export const FOLLOWUPSTATUS = ["PENDING", "DONE", "CANCELLED"] as const;
export type FollowUpStatus = (typeof FOLLOWUPSTATUS)[number];

const followUpSchema = new Schema(
  {
    leadId: {
      type: Schema.Types.ObjectId,
      ref: "Lead",
      required: true,
      index: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      enum: FOLLOWUPSTATUS,
      default: "PENDING",
      required: true,
    },
    scheduledAt: {
      type: Date,
      required: true,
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
  },
  { timestamps: true },
);

// used by the reminder cron
followUpSchema.index({ status: 1, scheduledAt: 1 });

export type FollowUp = InferSchemaType<typeof followUpSchema>;
export const FollowUpModel = model("FollowUp", followUpSchema);