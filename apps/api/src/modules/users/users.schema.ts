import { UserRole } from "@prisma/client";
import { z } from "zod";

export const createUserSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(10).max(128),
  department: z.string().trim().min(2).max(80).optional(),
  title: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(8).max(32).optional(),
  managerId: z.string().trim().min(1).max(40).optional(),
  role: z.nativeEnum(UserRole).default(UserRole.USER)
});

export const updateUserSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  department: z.string().trim().min(2).max(80).optional(),
  title: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(8).max(32).optional(),
  managerId: z.string().trim().min(1).max(40).nullable().optional(),
  role: z.nativeEnum(UserRole).optional(),
  isActive: z.boolean().optional()
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
