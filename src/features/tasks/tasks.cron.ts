import { schedule } from "node-cron";
import { Task } from "./tasks.model";
import { getClosedOrDeletedLeadIds } from "../lead/lead.helper";
import { Types } from "mongoose";

export const startTaskCron = () => {
    schedule("*/5 * * * *", async () => {
        try {
            const closedOrDeletedLeadIds = await getClosedOrDeletedLeadIds() as Types.ObjectId[];

            await Task.updateMany(
                { status: "PENDING", leadId: { $nin: closedOrDeletedLeadIds }, isOverdue: false, deadline: { $lt: new Date() } },
                { $set: { isOverdue: true } }
            );
        } catch (error) {
            console.log("Task cron error");
            console.log(error);
        }
    });
};

// 6b16e3155235942ef92145cf

// 6b11b4b9ce06e1daa2d23bf1