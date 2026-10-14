import * as z from "zod";

const HANDLE_PATTERN = /^[A-Za-z0-9_]{2,40}$/;

export const loginSchema = z.object({
  email: z
    .string()
    .transform((val) => val.trim())
    .refine((val) => val.length >= 2, "Please enter your handle or email address.")
    .refine(
      (value) => value.includes("@")
        ? z.string().email().safeParse(value).success
        : HANDLE_PATTERN.test(value),
      "Please enter a valid email address or Codeforces handle."
    ),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

export const registerSchema = z
  .object({
    name: z.string().min(2, "Full name is required.").max(80),
    email: z.string().email("Please enter a valid email address."),
    password: z.string().min(6, "Password must be at least 6 characters.").max(100),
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
