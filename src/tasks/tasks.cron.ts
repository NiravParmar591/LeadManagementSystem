import { schedule } from "node-cron";
import { Task } from "./tasks.model";

export const startTaskCron = () => {
    schedule("* * * * *", async () => {
        try {
            await Task.updateMany(
                { status: "PENDING", isOverdue: false, deadline: { $lt: new Date() } },
                { $set: { isOverdue: true } }
            );
        } catch (error) {
            console.log("Task cron error")
            console.log(error);
        }
    });
};