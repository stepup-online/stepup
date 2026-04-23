import { z } from "zod";

export const invoiceLineSchema = z.object({
  description: z.string().trim().min(2).max(200),
  hsnSacCode: z.string().trim().min(4).max(12).optional(),
  quantity: z.number().positive().default(1),
  unitPrice: z.number().positive(),
  taxRate: z.number().min(0).max(100).default(18)
});

export const createInvoiceSchema = z.object({
  invoiceNumber: z.string().trim().min(2).max(60),
  customerName: z.string().trim().min(2).max(160),
  customerEmail: z.string().trim().email().optional(),
  currency: z.string().trim().min(3).max(8).default("INR"),
  dueDate: z.string().datetime().optional(),
  notes: z.string().trim().min(1).max(1000).optional(),
  items: z.array(invoiceLineSchema).min(1).max(100)
});

export const updateInvoiceStatusSchema = z.object({
  status: z.enum(["DRAFT", "SENT", "PAID", "OVERDUE", "VOID"])
});

export const invoiceReminderSchema = z.object({
  subject: z.string().trim().min(3).max(160).default("Payment reminder"),
  message: z.string().trim().min(8).max(2000).default("Your invoice is due. Please review and process payment.")
});

export const invoicePaymentLinkSchema = z.object({
  expiresInDays: z.number().int().min(1).max(30).default(14),
  notifyCustomer: z.boolean().default(false)
});

export const invoicePaymentVerifySchema = z.object({
  razorpayPaymentId: z.string().trim().min(3).max(120).optional(),
  razorpayPaymentLinkId: z.string().trim().min(3).max(120).optional(),
  razorpayPaymentLinkReferenceId: z.string().trim().min(1).max(120).optional(),
  razorpayPaymentLinkStatus: z.string().trim().min(3).max(40).optional(),
  razorpaySignature: z.string().trim().min(16).max(256).optional()
});

export const invoiceOpsQuerySchema = z.object({
  status: z.enum(["DRAFT", "SENT", "PAID", "OVERDUE", "VOID"]).optional()
});

export const createInvoiceCreditNoteSchema = z.object({
  creditNoteNumber: z.string().trim().min(2).max(60),
  reason: z.string().trim().min(3).max(240),
  amount: z.number().positive(),
  taxAmount: z.number().min(0).default(0),
  notes: z.string().trim().min(1).max(1000).optional()
});

export const invoiceCollectionSweepSchema = z.object({
  overdueDays: z.coerce.number().int().min(1).max(90).default(7),
  reminderCadenceDays: z.coerce.number().int().min(1).max(30).default(3)
});

export const bulkInvoiceReminderSchema = z.object({
  invoiceIds: z.array(z.string().trim().min(1)).min(1).max(100),
  subject: z.string().trim().min(3).max(160).default("Payment reminder"),
  message: z.string().trim().min(8).max(2000).default("Your invoice is due. Please review and process payment.")
});

export const voidCreditNoteSchema = z.object({
  reason: z.string().trim().min(3).max(240)
});

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
export type UpdateInvoiceStatusInput = z.infer<typeof updateInvoiceStatusSchema>;
export type InvoiceReminderInput = z.infer<typeof invoiceReminderSchema>;
export type InvoicePaymentLinkInput = z.infer<typeof invoicePaymentLinkSchema>;
export type InvoicePaymentVerifyInput = z.infer<typeof invoicePaymentVerifySchema>;
export type InvoiceOpsQueryInput = z.infer<typeof invoiceOpsQuerySchema>;
export type CreateInvoiceCreditNoteInput = z.infer<typeof createInvoiceCreditNoteSchema>;
export type InvoiceCollectionSweepInput = z.infer<typeof invoiceCollectionSweepSchema>;
export type BulkInvoiceReminderInput = z.infer<typeof bulkInvoiceReminderSchema>;
export type VoidCreditNoteInput = z.infer<typeof voidCreditNoteSchema>;
