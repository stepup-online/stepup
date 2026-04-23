import { z } from "zod";

export const createCycleSchema = z.object({
  name: z.string().trim().min(2).max(160),
  reviewPeriod: z.string().trim().min(2).max(80)
});

export const createReviewSchema = z.object({
  cycleId: z.string().trim().min(1),
  employeeName: z.string().trim().min(2).max(160),
  reviewerName: z.string().trim().min(2).max(160),
  rating: z.number().int().min(1).max(5).default(3),
  strengths: z.string().trim().max(2000).optional(),
  improvements: z.string().trim().max(2000).optional(),
  goals: z.array(z.string().trim().min(2).max(240)).max(8).optional(),
  goalOutcomes: z.array(z.string().trim().min(2).max(240)).max(8).optional(),
  goalCompletionPct: z.number().min(0).max(100).optional(),
  rubric: z.object({
    execution: z.number().int().min(1).max(5),
    collaboration: z.number().int().min(1).max(5),
    ownership: z.number().int().min(1).max(5),
    growth: z.number().int().min(1).max(5)
  }).optional(),
  compensationChangePct: z.number().min(-100).max(100).optional(),
  compensationAction: z.enum(["HOLD", "RAISE", "BONUS", "PROMOTION"]).optional(),
  compensationNote: z.string().trim().max(500).optional(),
  compensationEffectiveMonth: z.string().trim().min(4).max(20).optional(),
  payrollSyncStatus: z.enum(["NOT_REQUIRED", "READY", "SYNCED"]).optional(),
  recommendedBand: z.string().trim().max(80).optional(),
  calibrationNote: z.string().trim().max(500).optional(),
  calibrationStatus: z.enum(["PENDING", "READY", "CALIBRATED"]).optional()
});

export const updateCycleStatusSchema = z.object({
  status: z.enum(["DRAFT", "ACTIVE", "COMPLETED"])
});

export const updateCycleSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  reviewPeriod: z.string().trim().min(2).max(80).optional()
});

export const updateReviewSchema = z.object({
  status: z.enum(["PENDING", "IN_REVIEW", "COMPLETED"]),
  rating: z.number().int().min(1).max(5).optional(),
  strengths: z.string().trim().max(2000).optional(),
  improvements: z.string().trim().max(2000).optional(),
  goals: z.array(z.string().trim().min(2).max(240)).max(8).optional(),
  goalOutcomes: z.array(z.string().trim().min(2).max(240)).max(8).optional(),
  goalCompletionPct: z.number().min(0).max(100).optional(),
  rubric: z.object({
    execution: z.number().int().min(1).max(5),
    collaboration: z.number().int().min(1).max(5),
    ownership: z.number().int().min(1).max(5),
    growth: z.number().int().min(1).max(5)
  }).optional(),
  compensationChangePct: z.number().min(-100).max(100).optional(),
  compensationAction: z.enum(["HOLD", "RAISE", "BONUS", "PROMOTION"]).optional(),
  compensationNote: z.string().trim().max(500).optional(),
  compensationEffectiveMonth: z.string().trim().min(4).max(20).optional(),
  payrollSyncStatus: z.enum(["NOT_REQUIRED", "READY", "SYNCED"]).optional(),
  recommendedBand: z.string().trim().max(80).optional(),
  calibrationNote: z.string().trim().max(500).optional(),
  calibrationStatus: z.enum(["PENDING", "READY", "CALIBRATED"]).optional()
});

export const exportCycleQuerySchema = z.object({
  format: z.enum(["json", "txt", "csv"]).default("json")
});

export type CreateCycleInput = z.infer<typeof createCycleSchema>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type UpdateCycleInput = z.infer<typeof updateCycleSchema>;
export type UpdateCycleStatusInput = z.infer<typeof updateCycleStatusSchema>;
export type UpdateReviewInput = z.infer<typeof updateReviewSchema>;
export type ExportCycleQueryInput = z.infer<typeof exportCycleQuerySchema>;
