import { schedule } from "node-cron";
import { FollowUp } from "./followup.model";
import { COMPLETED_LEADS, Lead } from "../lead/lead.model";
import { Types } from "mongoose";

export const startFollowUpCron = () => {
    schedule("*/5 * * * *", async () => {
        try {
            const closedOrDeletedLeadIds = await Lead.distinct("_id", {
                $or: [
                    { status: { $in: COMPLETED_LEADS } },
                    { isDeleted: true }
                ]
            }) as Types.ObjectId[];

            await FollowUp.updateMany(
                { status: "PENDING", leadId: { $nin: closedOrDeletedLeadIds }, scheduledAt: { $lt: new Date() }, isOverdue: false },
                { $set: { isOverdue: true } }
            );
        } catch (err) {
            console.log("Follow up cron error");
            console.error(err);
        }
    });
};