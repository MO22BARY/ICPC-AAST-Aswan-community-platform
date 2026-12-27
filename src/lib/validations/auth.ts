import * as z from "zod";

/** Trimmed, because a phone keyboard ends the word it suggests with a space. */
const username = z
  .string()
  .trim()
  .min(3, "Username must be at least 3 characters.")
  .max(30, "Username must be 30 characters or fewer.")
  .regex(/^[A-Za-z0-9_]+$/, "Use only letters, numbers, and underscores.");

const password = z.string().min(8, "Password must be at least 8 characters.");

export const loginSchema = z.object({ username, password });

/** What the server accepts for a new account; the form below asks for a little more. */
export const newAccountSchema = z.object({ username, password: password.max(100) });

export const registerSchema = newAccountSchema
  .extend({
    confirmPassword: z.string(),
    agreed: z.literal(true, {
      errorMap: () => ({ message: "You must agree to the community terms and conditions." }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
