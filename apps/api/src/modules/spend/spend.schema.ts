import { z } from "zod";

const spendStatusSchema = z.enum(["PENDING", "APPROVED", "FLAGGED", "REIMBURSED"]);
const spendPolicyStatusSchema = z.enum(["CLEAR", "REVIEW", "RECEIPT_REQUIRED"]);
const spendBudgetApplyModeSchema = z.enum(["COMMITTED", "ACTUAL"]);
const spendModeSchema = z.enum(["REIMBURSEMENT", "CARD"]);

export const listSpendRequestsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: spendStatusSchema.optional(),
  category: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12)
});

export const exportSpendRequestsQuerySchema = z.object({
  format: z.enum(["csv", "json"]).default("json"),
  q: z.string().trim().max(120).optional(),
  status: spendStatusSchema.optional(),
  category: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50)
});

export const spendOpsQuerySchema = z.object({
  status: spendStatusSchema.optional(),
  category: z.string().trim().max(80).optional()
});

export const createSpendRequestSchema = z.object({
  employee: z.string().trim().min(2).max(120),
  merchant: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(80),
  amount: z.number().positive(),
  spendMode: spendModeSchema.default("REIMBURSEMENT"),
  cardLabel: z.string().trim().max(120).optional(),
  cardLast4: z.string().trim().regex(/^\d{4}$/).optional(),
  policyNote: z.string().trim().max(500).optional()
});

export const updateSpendRequestStatusSchema = z.object({
  status: spendStatusSchema,
  note: z.string().trim().max(500).optional(),
  financeReference: z.string().trim().max(120).optional()
});

export const attachSpendReceiptSchema = z.object({
  name: z.string().trim().min(1).max(160),
  contentType: z.string().trim().min(3).max(120),
  contentBase64: z.string().trim().min(8),
  sizeBytes: z.number().int().positive().max(10 * 1024 * 1024).optional()
});

export const applySpendToBudgetSchema = z.object({
  allocationId: z.string().trim().min(1),
  mode: spendBudgetApplyModeSchema
});

export type ListSpendRequestsQueryInput = z.infer<typeof listSpendRequestsQuerySchema>;
export type ExportSpendRequestsQueryInput = z.infer<typeof exportSpendRequestsQuerySchema>;
export type CreateSpendRequestInput = z.infer<typeof createSpendRequestSchema>;
export type UpdateSpendRequestStatusInput = z.infer<typeof updateSpendRequestStatusSchema>;
export type AttachSpendReceiptInput = z.infer<typeof attachSpendReceiptSchema>;
export type ApplySpendToBudgetInput = z.infer<typeof applySpendToBudgetSchema>;
export type SpendOpsQueryInput = z.infer<typeof spendOpsQuerySchema>;
export type SpendPolicyStatus = z.infer<typeof spendPolicyStatusSchema>;
