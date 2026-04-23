import { z } from "zod";

export const createGstReturnSchema = z.object({
  returnType: z.string().trim().min(2).max(40),
  period: z.string().trim().min(2).max(20),
  outwardTax: z.number().min(0).default(0),
  inwardTax: z.number().min(0).default(0)
});

export const updateGstReturnSchema = z.object({
  status: z.string().trim().min(2).max(40).optional(),
  filedAt: z.string().datetime().optional()
});

export const gstPeriodSchema = z.object({
  period: z.string().trim().regex(/^\d{4}-\d{2}$/)
});

export const exportGstQuerySchema = z.object({
  format: z.enum(["csv", "json"]).default("json"),
  period: z.string().trim().regex(/^\d{4}-\d{2}$/).optional()
});

export const createGstPortalAdapterSchema = z.object({
  provider: z.enum(["NIC", "CLEAR_TAX", "RAZORPAYX"]),
  gstin: z.string().trim().min(15).max(20),
  credentialsJson: z.record(z.unknown()).optional()
});

export const gstPortalSyncSchema = z.object({
  period: z.string().trim().regex(/^\d{4}-\d{2}$/),
  returnTypes: z.array(z.string().trim().min(2).max(20)).default(["GSTR-1", "GSTR-3B"])
});

export const gstReconcileSchema = z.object({
  period: z.string().trim().regex(/^\d{4}-\d{2}$/),
  tolerance: z.number().min(0).max(1000).default(0.01)
});

export const gstFilingFlowSchema = z.object({
  action: z.enum(["INITIATE", "SUBMIT", "ACKNOWLEDGE"]),
  ackNumber: z.string().trim().max(120).optional(),
  filedVia: z.enum(["PORTAL", "API", "ASP"]).optional()
});

export const gstEInvoiceSchema = z.object({
  invoiceId: z.string().trim().min(1),
  irn: z.string().trim().min(16).max(64).optional(),
  status: z.enum(["DRAFT", "GENERATED", "CANCELLED"]).default("DRAFT"),
  cancelReason: z.string().trim().max(120).optional()
});

export const gstEWayBillSchema = z.object({
  invoiceId: z.string().trim().min(1),
  ewbNumber: z.string().trim().min(8).max(30).optional(),
  status: z.enum(["DRAFT", "GENERATED", "CANCELLED"]).default("DRAFT"),
  transportMode: z.enum(["ROAD", "RAIL", "AIR", "SHIP"]).optional(),
  distanceKm: z.number().min(0).max(10000).optional()
});

export type CreateGstReturnInput = z.infer<typeof createGstReturnSchema>;
export type UpdateGstReturnInput = z.infer<typeof updateGstReturnSchema>;
export type GstPeriodInput = z.infer<typeof gstPeriodSchema>;
export type ExportGstQueryInput = z.infer<typeof exportGstQuerySchema>;
export type CreateGstPortalAdapterInput = z.infer<typeof createGstPortalAdapterSchema>;
export type GstPortalSyncInput = z.infer<typeof gstPortalSyncSchema>;
export type GstReconcileInput = z.infer<typeof gstReconcileSchema>;
export type GstFilingFlowInput = z.infer<typeof gstFilingFlowSchema>;
export type GstEInvoiceInput = z.infer<typeof gstEInvoiceSchema>;
export type GstEWayBillInput = z.infer<typeof gstEWayBillSchema>;
