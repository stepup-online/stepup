import { z } from "zod";

export const createEmployeeSchema = z.object({
  employeeCode: z.string().trim().min(2).max(40),
  fullName: z.string().trim().min(2).max(160),
  email: z.string().trim().email(),
  phone: z.string().trim().max(30).optional(),
  personalEmail: z.string().trim().email().optional(),
  department: z.string().trim().min(2).max(120),
  title: z.string().trim().min(2).max(120),
  managerName: z.string().trim().max(160).optional(),
  joinDate: z.string().datetime(),
  location: z.string().trim().max(120).optional(),
  emergencyContactName: z.string().trim().max(160).optional(),
  emergencyContactPhone: z.string().trim().max(30).optional(),
  documents: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
  lifecycleNote: z.string().trim().max(500).optional(),
  employmentType: z.enum(["FULL_TIME", "PART_TIME", "CONTRACT", "INTERN"]).default("FULL_TIME")
});

export const updateEmployeeSchema = z.object({
  department: z.string().trim().min(2).max(120).optional(),
  title: z.string().trim().min(2).max(120).optional(),
  managerName: z.string().trim().max(160).optional(),
  location: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(30).optional(),
  personalEmail: z.string().trim().email().optional(),
  emergencyContactName: z.string().trim().max(160).optional(),
  emergencyContactPhone: z.string().trim().max(30).optional(),
  documents: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  lifecycleNote: z.string().trim().max(500).optional(),
  status: z.enum(["ACTIVE", "ONBOARDING", "ON_LEAVE", "EXITED"]).optional()
});

export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
