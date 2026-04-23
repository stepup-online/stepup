import { z } from "zod";

export const createBankAccountSchema = z.object({
  name: z.string().trim().min(2).max(120),
  bankName: z.string().trim().min(2).max(120),
  accountNumberMasked: z.string().trim().min(4).max(40),
  currency: z.string().trim().min(3).max(10).default("INR"),
  openingBalance: z.number().default(0)
});

export const createStatementLineSchema = z.object({
  txnDate: z.string().datetime(),
  narration: z.string().trim().min(2).max(240),
  amount: z.number().positive(),
  direction: z.enum(["CREDIT", "DEBIT"]),
  reference: z.string().trim().min(1).max(120).optional()
});

export const createStatementImportSchema = z.object({
  bankAccountId: z.string().trim().min(1),
  periodLabel: z.string().trim().min(2).max(120),
  openingBalance: z.number().default(0),
  closingBalance: z.number().default(0),
  lines: z.array(createStatementLineSchema).min(1).max(500)
});

export const matchStatementLineSchema = z.object({
  entityType: z.enum(["BOOK_ENTRY", "INVOICE", "PURCHASE_ORDER", "PURCHASE_BILL"]),
  entityId: z.string().trim().min(1),
  notes: z.string().trim().min(1).max(500).optional()
});

export const updateStatementLineStatusSchema = z.object({
  status: z.enum(["OPEN", "REVIEW", "IGNORED"]),
  notes: z.string().trim().min(1).max(500).optional()
});

export const exportBankReconQuerySchema = z.object({
  format: z.enum(["csv", "json"]).default("csv"),
  importId: z.string().trim().min(1).optional(),
  status: z.enum(["OPEN", "REVIEW", "IGNORED", "MATCHED", "UNMATCHED"]).optional()
});

export const bankReconOpsQuerySchema = z.object({
  status: z.enum(["OPEN", "REVIEW", "IGNORED", "MATCHED", "UNMATCHED"]).optional()
});

export const bankReconReviewSweepSchema = z.object({
  reviewCadenceDays: z.coerce.number().int().min(1).max(60).default(3)
});

export type CreateBankAccountInput = z.infer<typeof createBankAccountSchema>;
export type CreateStatementImportInput = z.infer<typeof createStatementImportSchema>;
export type MatchStatementLineInput = z.infer<typeof matchStatementLineSchema>;
export type UpdateStatementLineStatusInput = z.infer<typeof updateStatementLineStatusSchema>;
export type ExportBankReconQueryInput = z.infer<typeof exportBankReconQuerySchema>;
export type BankReconOpsQueryInput = z.infer<typeof bankReconOpsQuerySchema>;
export type BankReconReviewSweepInput = z.infer<typeof bankReconReviewSweepSchema>;
