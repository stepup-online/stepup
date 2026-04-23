import { z } from "zod";

export const createBookAccountSchema = z.object({
  code: z.string().trim().min(2).max(40).transform((value) => value.toUpperCase()),
  name: z.string().trim().min(2).max(120),
  type: z.string().trim().min(2).max(40).transform((value) => value.toUpperCase()),
  category: z.string().trim().min(2).max(40).transform((value) => value.toUpperCase())
});

export const createLedgerEntrySchema = z.object({
  accountId: z.string().trim().min(1),
  counterAccountId: z.string().trim().min(1),
  description: z.string().trim().min(2).max(300),
  entryDate: z.string().datetime().optional(),
  debit: z.number().min(0).default(0),
  credit: z.number().min(0).default(0),
  reference: z.string().trim().max(120).optional()
}).refine(
  (value) => {
    const debitPositive = value.debit > 0;
    const creditPositive = value.credit > 0;
    return debitPositive !== creditPositive && value.accountId !== value.counterAccountId;
  },
  {
    message: "Use two different accounts and set exactly one of debit or credit greater than zero.",
    path: ["debit"]
  }
);

export const bookStatementQuerySchema = z.object({
  accountId: z.string().trim().min(1),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional()
});

export const exportBooksQuerySchema = z.object({
  format: z.enum(["csv", "json"]).default("json"),
  report: z
    .enum(["trial-balance", "pnl", "balance-sheet", "ledger-overview", "finance-control", "statement"])
    .default("trial-balance"),
  accountId: z.string().trim().min(1).optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional()
});

export const booksOpsQuerySchema = z.object({
  category: z.string().trim().min(2).max(40).optional()
});

export const createBookClosePeriodSchema = z.object({
  label: z.string().trim().min(2).max(80),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  notes: z.string().trim().max(500).optional()
}).refine((value) => new Date(value.endDate).getTime() >= new Date(value.startDate).getTime(), {
  message: "Close period end date must be on or after the start date.",
  path: ["endDate"]
});

export const bookReconcileSchema = z.object({
  accountId: z.string().trim().min(1).optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional()
});

export type CreateBookAccountInput = z.infer<typeof createBookAccountSchema>;
export type CreateLedgerEntryInput = z.infer<typeof createLedgerEntrySchema>;
export type BookStatementQueryInput = z.infer<typeof bookStatementQuerySchema>;
export type ExportBooksQueryInput = z.infer<typeof exportBooksQuerySchema>;
export type BooksOpsQueryInput = z.infer<typeof booksOpsQuerySchema>;
export type CreateBookClosePeriodInput = z.infer<typeof createBookClosePeriodSchema>;
export type BookReconcileInput = z.infer<typeof bookReconcileSchema>;
