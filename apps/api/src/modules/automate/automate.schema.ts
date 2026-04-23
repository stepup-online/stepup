import { z } from "zod";

export const createWorkflowSchema = z.object({
  name: z.string().trim().min(2).max(120),
  triggerType: z.string().trim().min(2).max(40),
  definition: z.object({
    nodes: z.array(z.object({ id: z.string(), type: z.string(), label: z.string() })).default([]),
    edges: z.array(z.object({ from: z.string(), to: z.string() })).default([])
  }),
  status: z.string().trim().min(2).max(20).default("ACTIVE")
});

export const runWorkflowSchema = z.object({
  input: z.record(z.string(), z.any()).default({})
});

export const updateWorkflowSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  triggerType: z.string().trim().min(2).max(40).optional(),
  status: z.enum(["ACTIVE", "PAUSED", "DRAFT", "ARCHIVED"]).optional()
});

export const exportAutomateQuerySchema = z.object({
  format: z.enum(["csv", "json"]).default("json")
});

export const automateOpsQuerySchema = z.object({
  workflowId: z.string().trim().min(1).optional()
});

export type CreateWorkflowInput = z.infer<typeof createWorkflowSchema>;
export type RunWorkflowInput = z.infer<typeof runWorkflowSchema>;
export type UpdateWorkflowInput = z.infer<typeof updateWorkflowSchema>;
export type ExportAutomateQueryInput = z.infer<typeof exportAutomateQuerySchema>;
export type AutomateOpsQueryInput = z.infer<typeof automateOpsQuerySchema>;
