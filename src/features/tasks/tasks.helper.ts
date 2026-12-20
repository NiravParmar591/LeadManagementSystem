import { createHttpError } from "../shared/shared";
import { Task, TaskStatus } from "./tasks.model";

export const getTaskOrThrow = async (id: string) => {
    const task = await Task.findById(id);
    if (!task) throw createHttpError("Task not found", 404);
    return task;
};

export const assertTasksStatus = (taskStatus: TaskStatus) => {
    if (taskStatus !== "PENDING") throw createHttpError(`Task is already ${taskStatus.toLowerCase()}, so it can't be changed`, 409);  
};