import { z } from "zod";

export const createBdeLogValidator = z.object({
    note: z.string({ error: "Note is required" })
        .trim()
        .min(1, "Note cannot be empty")
        .max(1000, "Note is too long"),
});

export type createBdeLogInput = z.infer<typeof createBdeLogValidator>;