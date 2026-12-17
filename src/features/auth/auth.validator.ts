import { z } from "zod";

export const loginValidator = z.object({
    email: z
        .string({
            error: (iss): string => iss.input === undefined ? "Email is requried" : "Invalid email address"
        })
        .trim()
        .toLowerCase(),
    password: z
        .string({
            error: "Password is requried"
        })
        .min(8, "Password must be at least 8 characters")
});

export type loginInput = z.infer<typeof loginValidator>;