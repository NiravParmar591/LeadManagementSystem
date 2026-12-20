import { schedule } from "node-cron";
import { FollowUp } from "./followup.model";
import { Types } from "mongoose";
import { getClosedOrDeletedLeadIds } from "../lead/lead.helper";

export const startFollowUpCron = () => {
    schedule("*/5 * * * *", async () => {
        try {
            const closedOrDeletedLeadIds = await getClosedOrDeletedLeadIds() as Types.ObjectId[];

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