import { schedule } from "node-cron";
import { FollowUp } from "./followup.model";

export const startFollowUpCron = () => {
    schedule("*/5 * * * *", async () => {
        try {
            await FollowUp.updateMany(
                { status: "PENDING", scheduledAt: { $lt: new Date() }, isOverdue: false },
                { $set: { isOverdue: true } }
            );
        } catch (err) {
            console.log("Follow up cron error");
            console.error(err);
        }
    });
};