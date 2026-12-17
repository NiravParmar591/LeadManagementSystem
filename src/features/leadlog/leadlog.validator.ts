import { z } from "zod";

export const createBdeLogValidator = z.object({
    note: z.string({ error: "Note is required" })
        .trim()
        .min(1, "Note cannot be empty")
        .max(1000, "Note is too long"),
});

export const getLogsQueryValidator = z.object({
    page: z.coerce
        .number({ error: "Page must be a number" })
        .int("Page must be a whole number")
        .min(1, "Page must be at least 1")
        .default(1),
    limit: z.coerce
        .number({ error: "Limit must be a number" })
        .int("Limit must be a whole number")
        .min(1, "Limit must be at least 1")
        .max(100, "Limit cannot be more than 100")
        .default(20),
    source: z.enum(["system", "BDE"], {
        error: "Source must be either 'system' or 'BDE'"
    }).optional(),
    sortOrder: z.enum(["asc", "desc"], {
        error: "Sort order must be either asc or desc"
    }).default("desc")
});

export type createBdeLogInput = z.infer<typeof createBdeLogValidator>;
export type getLogsInput = z.infer<typeof getLogsQueryValidator>;