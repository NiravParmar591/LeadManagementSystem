import { z } from "zod";
import { ObjectId } from "../shared/shared.validator";

export const createTaskValidator = z.object({
    leadId: ObjectId("Lead"),
    assignedTo: ObjectId("AssigneTo"),
    title: z
        .string({
            error: "Title is required",
        })
        .trim()
        .min(3, "Title must be at least 3 characters")
        .max(150, "Title must not exceed 150 characters"),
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

export type createTaskInput = z.infer<typeof createTaskValidator>;