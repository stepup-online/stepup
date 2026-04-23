import { z } from "zod";

export const createConstructionProjectSchema = z.object({
  projectCode: z.string().trim().min(2).max(80),
  name: z.string().trim().min(2).max(160),
  siteLocation: z.string().trim().min(2).max(160),
  clientName: z.string().trim().max(160).optional(),
  contractValue: z.number().min(0).default(0)
});

export const createConstructionBOQLineSchema = z.object({
  projectId: z.string().trim().min(1),
  itemCode: z.string().trim().min(1).max(80),
  description: z.string().trim().min(2).max(240),
  quantity: z.number().min(0).default(0),
  unit: z.string().trim().min(1).max(40),
  budgetAmount: z.number().min(0).default(0)
});

export const createConstructionSiteUpdateSchema = z.object({
  updateRef: z.string().trim().min(2).max(80),
  projectId: z.string().trim().min(1),
  reportedBy: z.string().trim().max(160).optional(),
  progressPct: z.number().min(0).max(100).default(0),
  reportedAt: z.string().datetime(),
  notes: z.string().trim().max(1000).optional()
});

export const updateConstructionSiteUpdateStatusSchema = z.object({
  status: z.enum(["REPORTED", "REVIEWED", "ACTION_NEEDED", "CLOSED"]),
  notes: z.string().trim().max(1000).optional()
});

export type CreateConstructionProjectInput = z.infer<typeof createConstructionProjectSchema>;
export type CreateConstructionBOQLineInput = z.infer<typeof createConstructionBOQLineSchema>;
export type CreateConstructionSiteUpdateInput = z.infer<typeof createConstructionSiteUpdateSchema>;
export type UpdateConstructionSiteUpdateStatusInput = z.infer<typeof updateConstructionSiteUpdateStatusSchema>;
