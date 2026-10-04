import * as z from "zod";

export const loginSchema = z.object({
  email: z.string().min(2, "Please enter your handle or email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

export const registerSchema = z
  .object({
    name: z.string().min(2, "Full name is required.").max(80),
    email: z.string().email("Please enter a valid email address."),
    cfHandle: z
      .string()
      .max(40, "Codeforces handle is too long.")
      .optional()
      .or(z.literal("")),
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
