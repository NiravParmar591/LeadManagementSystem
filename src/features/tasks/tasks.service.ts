import { QueryFilter, Types } from "mongoose";
import { completed_leads, COMPLETED_LEADS, Lead } from "../lead/lead.model";
import { createHttpError, getSearchRegex, ServiceContext } from "../shared/shared";
import { idInput } from "../shared/shared.validator";
import User from "../user/user.model";
import { ITask, Task } from "./tasks.model";
import { taskPopulate } from "./tasks.populate";
import { createTaskInput, readTasksInput, updateTaskInput, updateTaskStatusInput } from "./tasks.validator";
import { createSystemLog } from "../leadlog/leadlog.service";

export const createTaskService = async ({ input: { leadId, assignedTo, title, note, deadline }, user }: ServiceContext<createTaskInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const lead = await Lead.findById(leadId);
    if (!lead) throw createHttpError("Lead not found", 404);
    if (user.role === "Manager" && String(lead.managerId) !== String(user._id)) throw createHttpError("This is not your lead", 403);
    if (COMPLETED_LEADS.includes(lead.status as completed_leads)) throw createHttpError("Lead already completed.", 409);

    const assignToUser = await User.findById(assignedTo);
    if (!assignToUser) throw createHttpError("AssignTo User not found", 404);
    if (String(lead.bdeId) !== String(assignToUser._id)) throw createHttpError("Cannot assign task to a user who is not assigned to this lead.", 403);

    const newTasks = new Task({ leadId, assignedTo, title, note, deadline, createdBy: user._id });
    await newTasks.save();
    await newTasks.populate(taskPopulate);
    await createSystemLog({ leadId: lead._id, taskId: newTasks._id, action: "TASK_CREATED", performedBy: user._id });

    return {
        message: "New task created successfully",
        taskData: newTasks
    };
};

export const readLeadTasksService = async ({ input: { id, search, status, page, limit, overdue }, user }: ServiceContext<idInput & readTasksInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const lead = await Lead.findById(id);
    if (!lead) throw createHttpError("Lead not found", 404);

    if (user.role === "Manager" && String(lead.managerId) !== String(user._id)) throw createHttpError("You are not allowed to view tasks of this lead", 403);
    if (user.role === "BDE" && String(lead.bdeId) !== String(user._id)) throw createHttpError("You are not allowed to view tasks of this lead", 403);

    const filter: QueryFilter<ITask> = { leadId: lead._id };

    if (status) filter.status = status;
    if (search) filter.title = getSearchRegex(search);
    if (overdue) filter.isOverdue = overdue;

    const [tasks, totalTasks] = await Promise.all([
        Task.find(filter).sort({ deadline: 1 }).skip((page - 1) * limit).limit(limit).populate(taskPopulate).lean(),
        Task.countDocuments(filter),
    ]);

    return {
        message: "Tasks fetched successfully",
        pagination: { page, limit, totalTasks, totalPages: Math.ceil(totalTasks / limit) },
        tasks
    };
};

export const readTabTasksService = async ({ input: { search, status, page, limit, overdue }, user }: ServiceContext<readTasksInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const filter: QueryFilter<ITask> = {};

    if (user.role === "Manager") {
        const managerTeamIds = await User.distinct("_id", { managerId: user._id });
        filter.assignedTo = { $in: managerTeamIds as Types.ObjectId[] };
    }
    else if (user.role === "BDE") {
        filter.assignedTo = user._id;
    }

    if (status) filter.status = status;
    if (search) filter.title = getSearchRegex(search);
    if (overdue) filter.isOverdue = overdue;

    const [tasks, totalTasks] = await Promise.all([
        Task.find(filter).sort({ deadline: 1 }).skip((page - 1) * limit).limit(limit).populate(taskPopulate).lean(),
        Task.countDocuments(filter),
    ]);

    return {
        message: "Tasks fetched successfully",
        pagination: { page, limit, totalTasks, totalPages: Math.ceil(totalTasks / limit) },
        tasks
    };
};

export const updateTaskStatusService = async ({ input: { id, status }, user }: ServiceContext<idInput & updateTaskStatusInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const task = await Task.findById(id);
    if (!task) throw createHttpError("Task not found", 404);

    if (task.status === "CANCELLED" || task.status === "DONE") throw createHttpError(`Task is already ${task.status.toLowerCase()}`, 400);
    if (user.role !== "BDE" || String(task.assignedTo) !== String(user._id)) throw createHttpError("You are not authorized to update this task", 403);

    const fromTaskStatus = task.status;
    task.status = status;
    await task.save();
    await task.populate(taskPopulate);
    await createSystemLog({ leadId: task.leadId, taskId: task._id, action: "TASK_STATUS_CHANGED", performedBy: user._id, fromTaskStatus, toTaskStatus: status });

    return {
        message: "Task status updated successfully",
        taskData: task
    }
};

export const updateTaskService = async ({ input: { id, ...updateData }, user }: ServiceContext<idInput & updateTaskInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const task = await Task.findById(id);
    if (!task) throw createHttpError("Task not found", 404);

    if (String(task.createdBy) !== String(user._id)) throw createHttpError("You are not allowed to update this task", 403);
    if (task.status === "CANCELLED" || task.status === "DONE") throw createHttpError(`Task is already ${task.status.toLowerCase()}`, 400);

    for (const [key, value] of Object.entries(updateData)) {
        if (value !== undefined) task.set(key, value);
    }

    if (task.isModified()) {
        if (task.isModified("deadline")) {
            task.isOverdue = false;
            task.reminderSent = false;
        }
        await task.save();
        await createSystemLog({ leadId: task.leadId, taskId: task._id, action: "TASK_UPDATED", performedBy: user._id });
    }

    await task.populate(taskPopulate);

    return {
        message: "Task updated successfully",
        taskData: task
    };
};

export const deleteTaskService = async ({ input: { id }, user }: ServiceContext<idInput>) => {
    if (!user) throw createHttpError("Unauthorized", 401);

    const task = await Task.findById(id);
    if (!task) throw createHttpError("Task not found", 404);

    // if (user.role !== "Admin" && (String(task.createdBy) !== String(user._id))) throw createHttpError("You are not allowed to delete this task", 403);
    if (String(task.createdBy) !== String(user._id)) throw createHttpError("You are not allowed to delete this task", 403);
    if (task.status !== "PENDING") throw createHttpError(`Only pending tasks can be deleted (this task is ${task.status.toLowerCase()})`, 409);

    await task.deleteOne();
    await createSystemLog({ leadId: task.leadId, action: "TASK_DELETED", performedBy: user._id, note: task.title });

    return {
        message: "Task deleted successfully",
        taskTitle: task.title
    };
};