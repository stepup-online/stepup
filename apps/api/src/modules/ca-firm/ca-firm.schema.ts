import { z } from "zod";

export const createCAFirmClientSchema = z.object({
  clientCode: z.string().trim().min(2).max(80),
  legalName: z.string().trim().min(2).max(160),
  contactName: z.string().trim().max(160).optional(),
  phone: z.string().trim().min(6).max(40).optional(),
  email: z.string().trim().email().optional(),
  gstin: z.string().trim().max(30).optional()
});

export const createCAFirmComplianceTaskSchema = z.object({
  taskRef: z.string().trim().min(2).max(80),
  clientId: z.string().trim().min(1),
  taskType: z.string().trim().min(2).max(80),
  periodLabel: z.string().trim().min(2).max(80),
  dueDate: z.string().datetime(),
  assigneeName: z.string().trim().max(160).optional(),
  notes: z.string().trim().max(1000).optional()
});

export const updateCAFirmComplianceTaskStatusSchema = z.object({
  status: z.enum(["OPEN", "IN_PROGRESS", "FILED", "BLOCKED", "OVERDUE", "CANCELLED"]),
  notes: z.string().trim().max(1000).optional()
});

export type CreateCAFirmClientInput = z.infer<typeof createCAFirmClientSchema>;
export type CreateCAFirmComplianceTaskInput = z.infer<typeof createCAFirmComplianceTaskSchema>;
export type UpdateCAFirmComplianceTaskStatusInput = z.infer<typeof updateCAFirmComplianceTaskStatusSchema>;
