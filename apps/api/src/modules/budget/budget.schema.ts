import { z } from "zod";

const budgetStatusSchema = z.enum(["ACTIVE", "LOCKED", "ARCHIVED"]);
const budgetPeriodSchema = z.enum(["ALL", "MONTH", "QUARTER", "YEAR"]).default("ALL");
const budgetRiskSchema = z.enum(["ALL", "LOW", "MEDIUM", "HIGH"]).default("ALL");

export const listBudgetAllocationsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: budgetStatusSchema.optional(),
  period: budgetPeriodSchema,
  risk: budgetRiskSchema,
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12)
});

export const budgetSummaryQuerySchema = z.object({
  period: budgetPeriodSchema
});

export const createBudgetAllocationSchema = z.object({
  team: z.string().trim().min(2).max(120),
  owner: z.string().trim().min(2).max(120),
  period: budgetPeriodSchema.default("MONTH"),
  allocated: z.number().min(0),
  committed: z.number().min(0).default(0),
  actual: z.number().min(0).default(0),
  forecastCommitted: z.number().min(0).default(0),
  forecastActual: z.number().min(0).default(0),
  reviewNote: z.string().trim().max(500).optional()
});

export const updateBudgetAllocationSchema = z.object({
  allocated: z.number().min(0).optional(),
  period: budgetPeriodSchema.optional(),
  committed: z.number().min(0).optional(),
  actual: z.number().min(0).optional(),
  forecastCommitted: z.number().min(0).optional(),
  forecastActual: z.number().min(0).optional(),
  status: budgetStatusSchema.optional(),
  reviewNote: z.string().trim().max(500).optional()
});

export const reviewBudgetSweepSchema = z.object({
  period: budgetPeriodSchema,
  risk: budgetRiskSchema.optional()
});

export const budgetAlertSweepSchema = z.object({
  period: budgetPeriodSchema.default("ALL"),
  risk: budgetRiskSchema.default("ALL"),
  notifyAllAdmins: z.boolean().default(true)
});

export const budgetOpsQuerySchema = z.object({
  period: budgetPeriodSchema.default("ALL"),
  risk: budgetRiskSchema.default("ALL")
});

export const exportBudgetQuerySchema = z.object({
  format: z.enum(["csv", "json"]).default("json"),
  q: z.string().trim().max(120).optional(),
  status: budgetStatusSchema.optional(),
  period: budgetPeriodSchema,
  risk: budgetRiskSchema,
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50)
});

export type ListBudgetAllocationsQueryInput = z.infer<typeof listBudgetAllocationsQuerySchema>;
export type BudgetSummaryQueryInput = z.infer<typeof budgetSummaryQuerySchema>;
export type CreateBudgetAllocationInput = z.infer<typeof createBudgetAllocationSchema>;
export type UpdateBudgetAllocationInput = z.infer<typeof updateBudgetAllocationSchema>;
export type ReviewBudgetSweepInput = z.infer<typeof reviewBudgetSweepSchema>;
export type BudgetAlertSweepInput = z.infer<typeof budgetAlertSweepSchema>;
export type BudgetOpsQueryInput = z.infer<typeof budgetOpsQuerySchema>;
export type ExportBudgetQueryInput = z.infer<typeof exportBudgetQuerySchema>;
