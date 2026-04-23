import { z } from "zod";

export const createAssistSessionSchema = z.object({
  requesterName: z.string().trim().min(2).max(120),
  requesterEmail: z.string().trim().email(),
  deviceLabel: z.string().trim().min(2).max(160),
  accessMode: z.enum(["ATTENDED", "UNATTENDED"]).default("ATTENDED"),
  notes: z.string().trim().max(2000).optional(),
  scheduledFor: z.string().datetime().optional()
});

export const updateAssistSessionSchema = z.object({
  status: z.enum(["REQUESTED", "READY", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional(),
  notes: z.string().trim().max(2000).optional(),
  scheduledFor: z.string().datetime().nullable().optional()
});

export const exportAssistSessionsQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export const assistOpsQueueQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(12)
});

export const createAssistArtifactSchema = z.object({
  type: z.enum(["LOG", "SCREENSHOT", "FILE", "NOTE"]),
  content: z.string().trim().max(8000).optional(),
  metadataJson: z.record(z.unknown()).optional()
});

export const transferAssistSessionSchema = z.object({
  toUserId: z.string().trim().min(1),
  reason: z.string().trim().max(500).optional()
});

export const assistSessionLifecycleSchema = z.object({
  action: z.enum(["start", "pause", "resume", "end"]),
  reason: z.string().trim().max(500).optional()
});

export type CreateAssistSessionInput = z.infer<typeof createAssistSessionSchema>;
export type UpdateAssistSessionInput = z.infer<typeof updateAssistSessionSchema>;
export type ExportAssistSessionsQueryInput = z.infer<typeof exportAssistSessionsQuerySchema>;
export type AssistOpsQueueQueryInput = z.infer<typeof assistOpsQueueQuerySchema>;
export type CreateAssistArtifactInput = z.infer<typeof createAssistArtifactSchema>;
export type TransferAssistSessionInput = z.infer<typeof transferAssistSessionSchema>;
export type AssistSessionLifecycleInput = z.infer<typeof assistSessionLifecycleSchema>;
