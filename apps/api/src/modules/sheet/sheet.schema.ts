import { z } from "zod";

export const createWorkbookSchema = z.object({
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(600).optional(),
  columns: z.array(z.string().trim().min(1).max(80)).min(1).max(20),
  rows: z.array(z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()]))).max(200).default([])
});

export const updateWorkbookSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(600).optional(),
  columns: z.array(z.string().trim().min(1).max(80)).min(1).max(20).optional(),
  rows: z.array(z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()]))).max(500).optional()
});

export type CreateWorkbookInput = z.infer<typeof createWorkbookSchema>;
export type UpdateWorkbookInput = z.infer<typeof updateWorkbookSchema>;
