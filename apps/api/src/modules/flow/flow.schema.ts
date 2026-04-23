import { z } from "zod";

export const createFlowConnectionSchema = z.object({
  name: z.string().trim().min(2).max(120),
  source: z.string().trim().min(2).max(80),
  target: z.string().trim().min(2).max(80),
  trigger: z.string().trim().min(2).max(120),
  action: z.string().trim().min(2).max(120),
  status: z.string().trim().min(2).max(20).default("ACTIVE"),
  triggerConfig: z.record(z.any()).optional(),
  actionConfig: z.record(z.any()).optional()
});

export const triggerFlowWebhookSchema = z.object({
  payload: z.record(z.string(), z.any()).optional().default({})
});

export const updateFlowConnectionSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  source: z.string().trim().min(2).max(80).optional(),
  target: z.string().trim().min(2).max(80).optional(),
  trigger: z.string().trim().min(2).max(120).optional(),
  action: z.string().trim().min(2).max(120).optional(),
  status: z.enum(["ACTIVE", "PAUSED", "DRAFT", "ARCHIVED"]).optional()
});

export const exportFlowQuerySchema = z.object({
  format: z.enum(["csv", "json"]).default("json")
});

export const flowOpsQuerySchema = z.object({
  connectionId: z.string().trim().min(1).optional()
});

export type CreateFlowConnectionInput = z.infer<typeof createFlowConnectionSchema>;
export type TriggerFlowWebhookInput = z.infer<typeof triggerFlowWebhookSchema>;
export type UpdateFlowConnectionInput = z.infer<typeof updateFlowConnectionSchema>;
export type ExportFlowQueryInput = z.infer<typeof exportFlowQuerySchema>;
export type FlowOpsQueryInput = z.infer<typeof flowOpsQuerySchema>;
