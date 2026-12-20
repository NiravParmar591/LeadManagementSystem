import { z } from "zod";
import { ObjectId } from "../shared/shared.validator";
import { TASK_STATUSES } from "./tasks.model";

export const createTaskValidator = z.object({
    leadId: ObjectId("Lead"),
    assignedTo: ObjectId("AssigneTo"),
    title: z
        .string({
            error: (issue) =>
                issue.input === undefined ? "title is required" : "title must be a string",
        })
        .trim()
        .min(1, "title cannot be empty")
        .max(150, "title cannot exceed 150 characters"),
    deadline: z.coerce
        .date({
            error: (iss): string => iss.input === undefined ? "Deadline is required" : "Invalid deadline date",
        })
        .refine((d) => d.getTime() > Date.now(), "Deadline must be in the future"),
    note: z
        .string()
        .trim()
        .max(500, "Note must not exceed 500 characters")
        .optional(),
});

export const readTasksValidator = z.object({
    page: z.coerce
        .number({ error: "Page must be a number" })
        .int("Page must be a whole number")
        .min(1, "Page must be at least 1")
        .default(1),
    limit: z.coerce
        .number({ error: "Limit must be a number" })
        .int("Limit must be a whole number")
        .min(1, "Limit must be at least 1")
        .max(100, "Limit must not exceed 100")
        .default(10),
    status: z.enum(TASK_STATUSES, { error: "Invalid status" }).optional(),
    search: z.string().trim().max(100, "Search must not exceed 100 characters").optional(),
    overdue: z.enum(["true", "false"], { error: "Overdue must be true or false" })
        .transform((v) => v === "true")
        .optional(),
});

export const updateTaskStatusValidator = z.object({
    status: z.enum(["DONE", "CANCELLED"], {
        error: "Status must be either DONE or CANCELLED",
    })
});

export const updateTaskValidator = z.object({
    title: z
        .string({
            error: (issue) =>
                issue.input === undefined ? "title is required" : "title must be a string",
        })
        .trim()
        .min(1, "title cannot be empty")
        .max(150, "title cannot exceed 150 characters")
        .optional(),
    deadline: z.coerce.date({
        error: "Valid deadline is required"
    }).refine((d) => d.getTime() > Date.now(), "Deadline must be in the future").optional(),
    note: z.string({ error: "Note must be a string" })
        .trim()
        .max(500, { error: "Note cannot exceed 500 characters" })
        .optional()
}).strict().refine(
    (data) => Object.keys(data).length > 0,
    { error: "At least one field is required to update the lead" }
);

export type createTaskInput = z.infer<typeof createTaskValidator>;
export type readTasksInput = z.infer<typeof readTasksValidator>;
export type updateTaskStatusInput = z.infer<typeof updateTaskStatusValidator>;
export type updateTaskInput = z.infer<typeof updateTaskValidator>;