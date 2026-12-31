import * as z from "zod";

/** Trimmed, because a phone keyboard ends the word it suggests with a space. */
const username = z
  .string()
  .trim()
  .min(3, "Username must be at least 3 characters.")
  .max(30, "Username must be 30 characters or fewer.")
  .regex(/^[A-Za-z0-9_]+$/, "Use only letters, numbers, and underscores.");

/** Half an emoji, from a text cut in the middle of one, breaks the hashing instead of failing it. */
export const passwordText = z.string().regex(/^\P{Surrogate}*$/u, "This password holds a character that cannot be read.");

const password = passwordText.min(8, "Password must be at least 8 characters.");

/** The name coaches read on attendance and group lists. */
export const fullNameField = z
  .string()
  .trim()
  .min(2, "Full name needs at least 2 characters.")
  .max(60, "Full name must be 60 characters or fewer.")
  .regex(
    /^[\p{L}\p{M}\p{N}\s.'()-]+$/u,
    "Full name can only contain letters, digits and basic punctuation."
  );

export const loginSchema = z.object({ username, password });

/** What the server accepts for a new account; the form below asks for a little more. */
export const newAccountSchema = z.object({ name: fullNameField, username, password: password.max(100) });

export const registerSchema = newAccountSchema
  .extend({
    confirmPassword: z.string(),
    agreed: z.literal(true, {
      errorMap: () => ({ message: "Please agree to this before you register." }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
