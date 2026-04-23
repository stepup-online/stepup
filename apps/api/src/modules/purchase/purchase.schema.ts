import { z } from "zod";
import { purchaseReceiptInventoryItemSchema } from "../inventory/inventory.schema";

export const createVendorSchema = z.object({
  name: z.string().trim().min(2).max(160),
  email: z.string().trim().email().optional(),
  phone: z.string().trim().min(6).max(40).optional(),
  gstin: z.string().trim().min(5).max(24).optional(),
  city: z.string().trim().min(2).max(120).optional()
});

export const createPurchaseRfqSchema = z.object({
  rfqNumber: z.string().trim().min(2).max(60),
  vendorId: z.string().trim().min(1),
  title: z.string().trim().min(2).max(160),
  quotedAmount: z.number().min(0).optional(),
  expectedDate: z.string().datetime().optional(),
  notes: z.string().trim().min(1).max(1000).optional()
});

export const purchaseOrderLineSchema = z.object({
  description: z.string().trim().min(2).max(200),
  quantity: z.number().positive().default(1),
  unitPrice: z.number().min(0),
  taxRate: z.number().min(0).max(100).default(18),
  inventoryItemId: z.string().trim().min(1).optional()
});

export const createPurchaseOrderSchema = z.object({
  poNumber: z.string().trim().min(2).max(60),
  vendorId: z.string().trim().min(1),
  expectedDate: z.string().datetime().optional(),
  approvalRequired: z.boolean().optional(),
  notes: z.string().trim().min(1).max(1000).optional(),
  items: z.array(purchaseOrderLineSchema).min(1).max(100)
});

export const listPurchaseOrdersQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum([
    "DRAFT",
    "APPROVED",
    "ORDERED",
    "PARTIALLY_RECEIVED",
    "RECEIVED",
    "CLOSED",
    "CANCELLED"
  ]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12)
});

export const purchaseOpsQuerySchema = z.object({
  status: z.enum([
    "DRAFT",
    "APPROVED",
    "ORDERED",
    "PARTIALLY_RECEIVED",
    "RECEIVED",
    "CLOSED",
    "CANCELLED"
  ]).optional()
});

export const updatePurchaseOrderStatusSchema = z.object({
  status: z.enum([
    "DRAFT",
    "APPROVED",
    "ORDERED",
    "PARTIALLY_RECEIVED",
    "RECEIVED",
    "CLOSED",
    "CANCELLED"
  ]),
  notes: z.string().trim().max(1000).optional()
});

export const receivePurchaseOrderLineSchema = z.object({
  lineId: z.string().trim().min(1),
  quantity: z.number().positive(),
  inventoryItemId: z.string().trim().min(1).optional(),
  inventoryItem: purchaseReceiptInventoryItemSchema.optional(),
  notes: z.string().trim().min(1).max(1000).optional()
});

export const receivePurchaseOrderSchema = z.object({
  receipts: z.array(receivePurchaseOrderLineSchema).min(1).max(100)
});

export const createPurchaseBillSchema = z.object({
  invoiceNumber: z.string().trim().min(2).max(80),
  invoiceDate: z.string().datetime().optional(),
  subtotal: z.number().min(0),
  taxAmount: z.number().min(0).default(0),
  totalAmount: z.number().min(0),
  paymentDueDate: z.string().datetime().optional(),
  notes: z.string().trim().min(1).max(1000).optional()
});

export const updatePurchaseBillSchema = z.object({
  status: z.enum(["REVIEW", "VERIFIED", "VOIDED"]),
  notes: z.string().trim().min(1).max(1000).optional(),
  varianceAccepted: z.boolean().optional()
});

export const recordPurchaseBillPaymentSchema = z.object({
  method: z.enum(["BANK_TRANSFER", "NEFT", "UPI", "CHEQUE", "CASH", "OTHER"]),
  reference: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(1000).optional(),
  paidOutAt: z.string().datetime().optional()
});

export const updatePurchaseRfqStatusSchema = z.object({
  status: z.enum(["DRAFT", "SENT", "QUOTED", "SELECTED", "CLOSED", "CANCELLED"])
});

export type CreateVendorInput = z.infer<typeof createVendorSchema>;
export type CreatePurchaseRfqInput = z.infer<typeof createPurchaseRfqSchema>;
export type CreatePurchaseOrderInput = z.infer<typeof createPurchaseOrderSchema>;
export type ListPurchaseOrdersQueryInput = z.infer<typeof listPurchaseOrdersQuerySchema>;
export type PurchaseOpsQueryInput = z.infer<typeof purchaseOpsQuerySchema>;
export type UpdatePurchaseOrderStatusInput = z.infer<typeof updatePurchaseOrderStatusSchema>;
export type ReceivePurchaseOrderInput = z.infer<typeof receivePurchaseOrderSchema>;
export type CreatePurchaseBillInput = z.infer<typeof createPurchaseBillSchema>;
export type UpdatePurchaseBillInput = z.infer<typeof updatePurchaseBillSchema>;
export type RecordPurchaseBillPaymentInput = z.infer<typeof recordPurchaseBillPaymentSchema>;
export type UpdatePurchaseRfqStatusInput = z.infer<typeof updatePurchaseRfqStatusSchema>;
