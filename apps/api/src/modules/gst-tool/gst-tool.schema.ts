import { z } from "zod";

const supportedRates = [0, 5, 12, 18, 28] as const;

export const gstInvoicePartySchema = z.object({
  gstin: z.string().trim().min(0).max(20).optional(),
  name: z.string().trim().min(2).max(160),
  address: z.string().trim().min(3).max(300),
  state: z.string().trim().min(2).max(80)
});

export const gstInvoiceLineSchema = z.object({
  description: z.string().trim().min(2).max(200),
  hsnCode: z.string().trim().min(2).max(12).optional(),
  qty: z.number().positive(),
  price: z.number().min(0),
  discount: z.number().min(0).default(0),
  gstRate: z.union(supportedRates.map((rate) => z.literal(rate)) as any)
});

export const calculateGstInvoiceSchema = z.object({
  invoiceNumber: z.string().trim().min(2).max(60).optional(),
  invoiceDate: z.string().datetime().optional(),
  dueDate: z.string().datetime().optional(),
  seller: gstInvoicePartySchema.extend({
    gstin: z.string().trim().min(6).max(20)
  }),
  buyer: gstInvoicePartySchema,
  lineItems: z.array(gstInvoiceLineSchema).min(1).max(200)
});

export const saveGstInvoiceSchema = calculateGstInvoiceSchema.extend({
  invoiceNumber: z.string().trim().min(2).max(60),
  sessionId: z.string().trim().min(6).max(160).optional(),
  generatePdf: z.boolean().default(true)
});

export const gstInvoiceListQuerySchema = z.object({
  sessionId: z.string().trim().min(6).max(160).optional()
});

export type CalculateGstInvoiceInput = z.infer<typeof calculateGstInvoiceSchema>;
export type SaveGstInvoiceInput = z.infer<typeof saveGstInvoiceSchema>;
export type GstInvoiceListQuery = z.infer<typeof gstInvoiceListQuerySchema>;
