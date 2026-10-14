import * as z from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .email("Please enter a valid email address.")
    .transform((val) => val.trim()),
});

export const registerSchema = z
  .object({
    name: z.string().min(2, "Full name is required.").max(80),
    email: z.string().email("Please enter a valid email address."),
    agreed: z.literal(true, {
      errorMap: () => ({ message: "You must agree to the community terms and conditions." }),
    }),
  });

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
