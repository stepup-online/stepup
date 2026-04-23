import { z } from "zod";

export const qualityInspectionStatuses = ["OPEN", "HOLD", "FAILED", "PASSED", "CLOSED"] as const;
export const qualityNonConformanceStatuses = ["OPEN", "ASSIGNED", "RESOLVED", "CLOSED"] as const;
export const qualitySeverityValues = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;

export const listQualityInspectionsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum(qualityInspectionStatuses).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12)
});

export const listQualityNonConformancesQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum(qualityNonConformanceStatuses).optional(),
  severity: z.enum(qualitySeverityValues).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12)
});

export const createQualityInspectionSchema = z.object({
  inspectionNo: z.string().trim().min(2).max(60),
  manufacturingWorkOrderId: z.string().trim().min(1).optional(),
  checkpoint: z.string().trim().min(2).max(160),
  inspectorName: z.string().trim().min(2).max(120),
  status: z.enum(qualityInspectionStatuses).default("OPEN"),
  notes: z.string().trim().min(1).max(1000).optional()
});

export const updateQualityInspectionStatusSchema = z.object({
  status: z.enum(qualityInspectionStatuses),
  notes: z.string().trim().min(1).max(500).optional()
});

export const createQualityNonConformanceSchema = z.object({
  severity: z.enum(qualitySeverityValues).default("MEDIUM"),
  description: z.string().trim().min(2).max(500),
  correctiveAction: z.string().trim().min(1).max(500).optional(),
  assignedTo: z.string().trim().min(1).max(120).optional()
});

export const updateQualityNonConformanceSchema = z.object({
  status: z.enum(qualityNonConformanceStatuses),
  correctiveAction: z.string().trim().min(1).max(500).optional(),
  assignedTo: z.string().trim().min(1).max(120).optional()
});

export const exportQualityQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export type ListQualityInspectionsQueryInput = z.infer<typeof listQualityInspectionsQuerySchema>;
export type ListQualityNonConformancesQueryInput = z.infer<
  typeof listQualityNonConformancesQuerySchema
>;
export type CreateQualityInspectionInput = z.infer<typeof createQualityInspectionSchema>;
export type UpdateQualityInspectionStatusInput = z.infer<typeof updateQualityInspectionStatusSchema>;
export type CreateQualityNonConformanceInput = z.infer<typeof createQualityNonConformanceSchema>;
export type UpdateQualityNonConformanceInput = z.infer<typeof updateQualityNonConformanceSchema>;
export type ExportQualityQueryInput = z.infer<typeof exportQualityQuerySchema>;
