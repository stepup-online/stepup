import { z } from "zod";

export const registerSchema = z.object({
  companyName: z.string().min(2).max(120),
  companySlug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/),
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(10).max(128)
});

export const loginSchema = z.object({
  companySlug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/),
  email: z.string().email(),
  password: z.string().min(10).max(128)
});

export const forgotPasswordSchema = z.object({
  companySlug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/),
  email: z.string().email()
});

export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  password: z.string().min(10).max(128)
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
