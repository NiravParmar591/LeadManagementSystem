import { z } from "zod";
import mongoose from "mongoose";

export const ObjectId = (name: string) => z.string({ error: `${name} ID is required` }).trim().refine((id) => mongoose.isValidObjectId(id), { error: `Invalid ${name} ID` });

export const idValidator = z.object({
    id: z.string({ error: "ID is required" }).trim()
    .refine((id) => mongoose.isValidObjectId(id), {
        error: "Invalid ID"
    })
});

export type idInput = z.infer<typeof idValidator>;