import { z } from "zod";
import { FOLLOWUPSTATUS } from "./followup.model";

export const createFollowUpValidator = z.object({
    scheduledAt: z.coerce
        .date({
            error: (iss): string => iss.input === undefined ? "Scheduled is required" : "Invalid scheduled date",
        })
        .refine((d) => d.getTime() > Date.now(), "schedule date must be in the future"),
    note: z
        .string({
            error: (issue) => issue.input === undefined ? "note is required" : "note must be a string"
        })
        .trim()
        .min(1, "note is required")
        .max(500, "note cannot exceed 500 characters"),
    title: z
        .string({
            error: (issue) =>
                issue.input === undefined ? "title is required" : "title must be a string",
        })
        .trim()
        .min(1, "title cannot be empty")
        .max(150, "title cannot exceed 150 characters"),
}).strict();

export const getFollowUpsValidator = z.object({
    status: z.enum(FOLLOWUPSTATUS, {
        error: "status must be PENDING, DONE or CANCELLED",
    })
        .optional(),
    isOverdue: z.enum(["true", "false"], { error: "isOverdue must be true or false" })
        .transform((value) => value === "true")
        .optional(),
    page: z.coerce.number().int().min(1, "page must be at least 1").default(1),
    limit: z.coerce
        .number()
        .int()
        .min(1, "limit must be at least 1")
        .max(50, "limit cannot exceed 50")
        .default(10),
}).strict();

export const updateFollowUpStatusValidator = z.object({
    status: z.enum(["DONE", "CANCELLED"], {
        error: (issue) => issue.input === undefined ? "status is required" : "status must be DONE or CANCELLED",
    })
}).strict();

export const updateFollowUpValidator = createFollowUpValidator.pick({ title: true, note: true }).partial().refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one of title or note",
});

export const resheduleFollowUpValidator = z.object({
    rescheduledAt: z.coerce
    .date({
        error: (iss): string => iss.input === undefined ? "rescheduled date is required" : "Invalid rescheduled date",
    })
    .refine((d) => d.getTime() > Date.now(), "reshedule date must be in the future"),
});

export type createFollowUpInput = z.infer<typeof createFollowUpValidator>;
export type getFollowUpsInput = z.infer<typeof getFollowUpsValidator>;
export type updateFollowUpStatusInput = z.infer<typeof updateFollowUpStatusValidator>;
export type updateFollowUpInput = z.infer<typeof updateFollowUpValidator>;
export type resheduleFollowUpInput = z.infer<typeof resheduleFollowUpValidator>;