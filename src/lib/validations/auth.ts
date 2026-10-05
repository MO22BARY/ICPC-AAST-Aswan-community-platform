import * as z from "zod";

// The login field doubles as "email OR Codeforces handle / username":
//  - inputs containing "@" must be a well-formed email address
//  - otherwise they must be a plain handle/username (letters, digits, underscores, dots, hyphens)
// This rejects empty or weird values without breaking handle-based sign-in
// (admin, tourist, mona_cp, omar.taha, trainee1, ...).
const HANDLE_PATTERN = /^[A-Za-z0-9_.-]{2,50}$/;

export const loginSchema = z.object({
  email: z
    .string()
    .transform((val) => val.trim())
    .refine((val) => val.length >= 2, {
      message: "Please enter your handle or email address.",
    })
    .refine(
      (value) => {
        const trimmed = value.trim();
        return trimmed.includes("@")
          ? z.string().email().safeParse(trimmed).success
          : HANDLE_PATTERN.test(trimmed);
      },
      { message: "Please enter a valid email address or Codeforces handle." }
    ),
  password: z.string().min(1, "Please enter your password."),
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
