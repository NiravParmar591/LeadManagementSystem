import { z } from "zod";
import mongoose from "mongoose";
import { LEADSTATUS } from "./lead.model";

const ObjectId = (name: string) => z.string({ error: `${name} ID is required` }).trim().refine((id) => mongoose.isValidObjectId(id), { error: `Invalid ${name} ID` });

export const createLeadValidator = z.object({
    name: z.string({ error: "Lead name is required" }).trim().min(1, "Lead name cannot be empty"),
    email: z.email({ error: "Please provide a valid email address" }).trim().toLowerCase().optional(),
    phone: z.string({ error: "Phone number is required" }).trim().min(1, "Phone number cannot be empty"),
    company: z.string({ error: "Company must be a string" }).trim().optional(),
    source: z.string({ error: "Lead source is required" }).trim().min(1, "Lead source cannot be empty"),
    // status: z
    //     .enum(["New", "Contacted", "Qualified", "Proposal", "Negotiation", "Won", "Lost"], { error: "Invalid lead status" }).optional(),
});

export const assignLeadValidator = z.object({
    managerId: ObjectId("Manager").optional(),
    bdeId: ObjectId("BDE").optional(),
}).refine((d) => !!d.managerId !== !!d.bdeId, {
    error: "Send exactly one of managerId or bdeId"
});

export const updateLeadValidator = z.object({
    name: z.string({ error: "Name must be a string" }).trim().min(3, { error: "Name must contain at least 3 characters" }).max(100, { error: "Name cannot exceed 100 characters" }).optional(),
    email: z.email({ error: "Please provide a valid email address" }).optional(),
    phone: z.string({ error: "Phone must be a string" }).trim().min(10, { error: "Phone must contain at least 10 characters" }).max(15, { error: "Phone cannot exceed 15 characters" }).optional(),
    company: z.string({ error: "Company must be a string" }).trim().max(100, { error: "Company cannot exceed 100 characters" }).optional(),
    source: z.string({ error: "Source must be a string" }).trim().min(1, { error: "Source cannot be empty" }).optional(),
}).strict()
    .refine(
        (data) => Object.keys(data).length > 0,
        { error: "At least one field is required to update the lead" }
    );

export const updateLeadStatusValidator = z.object({
    status: z.enum(["New", "Contacted", "Qualified", "Won", "Lost"], { error: "Please provide a valid lead status" })
});

export const getLeadValidator = z.object({
    // page: z.string({ error: "Page must be a string" }).regex(/^\d+$/, "Page must be a valid number").transform(Number).pipe(z.number().int().min(1, "Page must be at least 1")).default(1),
    // limit: z.string({ error: "Limit must be a string" }).regex(/^\d+$/, "Limit must be a valid number").transform(Number).pipe(z.number().int().min(1, "Limit must be at least 1").max(100, "Limit cannot exceed 100")).default(100),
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
    search: z.string({ error: "Search must be a string" }).trim().optional(),
    status: z.enum(LEADSTATUS, { error: "Invalid lead status" }).optional(),
    source: z.string({ error: "Source must be a string" }).trim().optional(),
    managerId: z.string({ error: "Manager ID must be a string" })
        .refine(
            (id) => mongoose.Types.ObjectId.isValid(id),
            "Invalid manager ID"
        ).optional(),
    bdeId: z.string({ error: "BDE ID must be a string" })
        .refine(
            (id) => mongoose.Types.ObjectId.isValid(id),
            "Invalid BDE ID"
        ).optional(),
    sortBy: z.enum(["name", "email", "phone", "company", "source", "status", "createdAt", "updatedAt"], {
        error: "Invalid sort field",
    }).optional(),
    sortOrder: z.enum(["asc", "desc"], {
        error: "Sort order must be either asc or desc",
    }).default("desc")
});

export type createLeadInput = z.infer<typeof createLeadValidator>;
export type assignLeadInput = z.infer<typeof assignLeadValidator>;
export type UpdateLeadInput = z.infer<typeof updateLeadValidator>;
export type UpdateLeadStatusInput = z.infer<typeof updateLeadStatusValidator>;
export type GetLeadInput = z.infer<typeof getLeadValidator>;