import { z } from "zod";
import { ObjectId } from "../shared/shared.validator";

// Admin
export const createUserValidator = z.object({
    username: z
        .string({
            error: "Username is required"
        }).trim().min(3, "Username must be at least 3 characters").max(50, "Username must not exceed 50 characters").trim(),
    email: z
        .email({ error: (iss) => iss.input === undefined ? "Email is required" : "Invalid email address" })
        .trim().toLowerCase(),
    password: z
        .string({
            error: "Password is required"
        }).min(8, "Password must be at least 8 characters"),
    phone: z
        .string({
            error: "Phone number is required"
        }).trim().regex(/^\d{10}$/, "Invalid phone number"),
    role: z.enum(["Manager", "BDE"], {
        message: "Role must be either Manager or BDE",
    }),
});

export const filterGetUserAdminValidator = z.object({
    // Pagination
    // page: z.coerce.number().int().min(1, "Page must be at least 1").default(1),
    // limit: z.coerce.number().int().min(1, "Limit must be at least 1").max(100, "Limit cannot exceed 100").default(10),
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

    // Search
    search: z.string().trim().min(1).optional(),

    // Filter by role
    userRole: z.enum(["Manager", "BDE"], { error: "User role must be either Manager or BDE" }).optional(),

    // Filter by email
    // email: z.email("Invalid email address").optional(),

    // Sorting
    sortBy: z.enum(["username", "email", "role", "createdAt", "updatedAt"], { error: "Sort field must be username, email, role, createdAt, or updatedAt" }).default("createdAt"),
    sortOrder: z.enum(["asc", "desc"], { error: "Sort order must be either asc or desc" }).default("desc"),

    // active
    active: z.enum(["true", "false"], { error: "Active must be either true or false" }).transform(value => value === "true").optional(),

    // managerId accepts by the admin - for listout the manager specific BDEs
    managerId: ObjectId("Manager").optional()

    // Date filters
    // createdFrom: z.coerce.date().optional(),
    // createdTo: z.coerce.date().optional(),
});

export const updateUserValidator = z.object({
    role: z.enum(["Manager", "BDE"], {
        error: "Role must be either Manager or BDE"
    }).optional(),
    active: z.enum(["true", "false"], { error: "Active must be either true or false" }).transform(value => value === "true").optional(),
}).refine(
    (data) => data.role !== undefined || data.active !== undefined, {
    error: "At least one field is required"
});

export const updateProfileValidator = z.object({
    username: z
        .string().trim().min(3, "Username must be at least 3 characters").max(50, "Username must not exceed 50 characters").trim().optional(),
    email: z
        .email({ error: (iss) => iss.input === undefined ? "Email is required" : "Invalid email address" })
        .trim()
        .toLowerCase().optional(),
    phone: z
        .string().trim().regex(/^\d{10}$/, "Invalid phone number").optional()
}).strict().refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one field is required" }
);

export const managerIdValidator = z.object({
    managerId: ObjectId("Manager")
});

export const deleteUserValidator = z.object({
    reassignToId: ObjectId("ReassignToId").optional()
});

export type createUserInput = z.infer<typeof createUserValidator>;
export type filterGetUserAdminInput = z.infer<typeof filterGetUserAdminValidator>;
export type updateUserInput = z.infer<typeof updateUserValidator>;
export type updateProfileInput = z.infer<typeof updateProfileValidator>;
export type managerIdInput = z.infer<typeof managerIdValidator>;
export type deleteUserInput = z.infer<typeof deleteUserValidator>;