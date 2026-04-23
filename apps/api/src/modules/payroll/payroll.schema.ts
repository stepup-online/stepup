import { z } from "zod";

export const payrollItemSchema = z.object({
  employeeName: z.string().trim().min(2).max(160),
  employeeEmail: z.string().trim().email().optional(),
  basicPay: z.number().min(0),
  hra: z.number().min(0).default(0),
  specialPay: z.number().min(0).default(0),
  deductions: z.number().min(0).default(0)
});

export const createPayrollRunSchema = z.object({
  period: z.string().trim().min(4).max(20),
  items: z.array(payrollItemSchema).min(1).max(500)
});

export const updatePayrollRunStatusSchema = z.object({
  status: z.enum(["DRAFT", "PROCESSED", "PAID"])
});

export const recordPayrollDisbursementSchema = z.object({
  method: z.enum(["BANK_TRANSFER", "NEFT", "UPI", "CHEQUE", "CASH", "OTHER"]),
  reference: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(400).optional(),
  paidAt: z.string().datetime().optional()
});

export const exportPayrollQuerySchema = z.object({
  format: z.enum(["csv", "json"]).default("json")
});

export const payrollOpsQuerySchema = z.object({
  status: z.enum(["DRAFT", "PROCESSED", "PAID"]).optional()
});

export type CreatePayrollRunInput = z.infer<typeof createPayrollRunSchema>;
export type UpdatePayrollRunStatusInput = z.infer<typeof updatePayrollRunStatusSchema>;
export type RecordPayrollDisbursementInput = z.infer<typeof recordPayrollDisbursementSchema>;
export type ExportPayrollQueryInput = z.infer<typeof exportPayrollQuerySchema>;
export type PayrollOpsQueryInput = z.infer<typeof payrollOpsQuerySchema>;
