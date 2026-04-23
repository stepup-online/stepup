import { z } from "zod";

export const checkoutStatusValues = ["DRAFT", "LIVE", "PAID", "EXPIRED"] as const;

export const listCheckoutPagesQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum(checkoutStatusValues).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12)
});

export const exportCheckoutQuerySchema = z.object({
  format: z.enum(["csv", "json"]).default("json"),
  q: z.string().trim().max(120).optional(),
  status: z.enum(checkoutStatusValues).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50)
});

export const checkoutOpsQuerySchema = z.object({
  status: z.enum(checkoutStatusValues).optional()
});

export const checkoutCollectionSweepSchema = z.object({
  autoRefreshExpiredLinks: z.boolean().default(true),
  staleCollectionDays: z.coerce.number().int().min(1).max(60).default(7),
  followUpLeadDays: z.coerce.number().int().min(0).max(30).default(2)
});

export const createCheckoutPageSchema = z.object({
  name: z.string().trim().min(2).max(120),
  purpose: z.string().trim().min(2).max(160),
  amount: z.number().min(0).default(0),
  currency: z.string().trim().min(3).max(8).default("INR"),
  receiptMode: z.string().trim().min(2).max(80).default("GST invoice"),
  paymentLinkUrl: z.string().trim().url().optional()
});

export const updateCheckoutPageStatusSchema = z.object({
  status: z.enum(checkoutStatusValues)
});

export const updateCheckoutPageSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  purpose: z.string().trim().min(2).max(160).optional(),
  amount: z.number().min(0).optional(),
  currency: z.string().trim().min(3).max(8).optional(),
  receiptMode: z.string().trim().min(2).max(80).optional(),
  paymentLinkUrl: z.string().trim().url().nullable().optional()
});

export const createCheckoutReceiptSchema = z.object({
  payerName: z.string().trim().min(2).max(120),
  payerEmail: z.string().trim().email().optional(),
  amount: z.number().min(0).optional(),
  currency: z.string().trim().min(3).max(8).default("INR"),
  reference: z.string().trim().min(1).max(120).optional(),
  notes: z.string().trim().min(1).max(500).optional()
});

export const createCheckoutPaymentLinkSchema = z.object({
  expiresInDays: z.number().int().min(1).max(30).default(7),
  customerName: z.string().trim().min(2).max(120).optional(),
  customerEmail: z.string().trim().email().optional(),
  customerContact: z.string().trim().min(8).max(20).optional(),
  allowPartial: z.boolean().default(true)
});

export const verifyCheckoutPaymentSchema = z.object({
  payerName: z.string().trim().min(2).max(120).optional(),
  payerEmail: z.string().trim().email().optional(),
  payerContact: z.string().trim().min(8).max(20).optional(),
  amount: z.number().min(0).optional(),
  reference: z.string().trim().min(1).max(120).optional(),
  notes: z.string().trim().min(1).max(500).optional(),
  razorpayPaymentId: z.string().trim().min(1).optional(),
  razorpayPaymentLinkId: z.string().trim().min(1).optional(),
  razorpayPaymentLinkReferenceId: z.string().trim().min(1).optional(),
  razorpayPaymentLinkStatus: z.string().trim().min(1).optional(),
  razorpaySignature: z.string().trim().min(1).optional()
});

export const checkoutSettlementQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12)
});

export const checkoutSettlePageSchema = z.object({
  amount: z.number().min(0).optional(),
  reference: z.string().trim().min(1).max(120).optional(),
  notes: z.string().trim().min(1).max(500).optional()
});

export type ListCheckoutPagesQueryInput = z.infer<typeof listCheckoutPagesQuerySchema>;
export type ExportCheckoutQueryInput = z.infer<typeof exportCheckoutQuerySchema>;
export type CheckoutOpsQueryInput = z.infer<typeof checkoutOpsQuerySchema>;
export type CheckoutCollectionSweepInput = z.infer<typeof checkoutCollectionSweepSchema>;
export type CreateCheckoutPageInput = z.infer<typeof createCheckoutPageSchema>;
export type UpdateCheckoutPageStatusInput = z.infer<typeof updateCheckoutPageStatusSchema>;
export type UpdateCheckoutPageInput = z.infer<typeof updateCheckoutPageSchema>;
export type CreateCheckoutReceiptInput = z.infer<typeof createCheckoutReceiptSchema>;
export type CreateCheckoutPaymentLinkInput = z.infer<typeof createCheckoutPaymentLinkSchema>;
export type VerifyCheckoutPaymentInput = z.infer<typeof verifyCheckoutPaymentSchema>;
export type CheckoutSettlementQueryInput = z.infer<typeof checkoutSettlementQuerySchema>;
export type CheckoutSettlePageInput = z.infer<typeof checkoutSettlePageSchema>;
