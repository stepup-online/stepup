import { z } from "zod";

export const updateAdminConsoleUserStatusSchema = z.object({
  isActive: z.boolean()
});

export const exportAdminConsoleQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export const createPolicySchema = z.object({
  name: z.string().trim().min(2).max(160),
  key: z.string().trim().min(2).max(80).regex(/^[a-z0-9-_]+$/),
  type: z.enum(["SECURITY", "ACCESS", "DATA_RETENTION", "COMPLIANCE"]).default("SECURITY"),
  configJson: z.record(z.unknown()).optional(),
  isActive: z.boolean().default(true)
});

export const updatePolicySchema = createPolicySchema.partial().omit({ key: true });

export const auditSearchQuerySchema = z.object({
  action: z.string().trim().max(120).optional(),
  entityType: z.string().trim().max(80).optional(),
  actorId: z.string().trim().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
});

export type UpdateAdminConsoleUserStatusInput = z.infer<typeof updateAdminConsoleUserStatusSchema>;
export type ExportAdminConsoleQueryInput = z.infer<typeof exportAdminConsoleQuerySchema>;
export type CreatePolicyInput = z.infer<typeof createPolicySchema>;
export type UpdatePolicyInput = z.infer<typeof updatePolicySchema>;
export type AuditSearchQueryInput = z.infer<typeof auditSearchQuerySchema>;
