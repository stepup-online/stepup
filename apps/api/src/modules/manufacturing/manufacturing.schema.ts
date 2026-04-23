import { z } from "zod";

export const manufacturingWorkOrderStatuses = [
  "PLANNED",
  "IN_PROGRESS",
  "BLOCKED",
  "COMPLETED",
  "CANCELLED"
] as const;

export const manufacturingStageStatuses = ["PENDING", "ACTIVE", "BLOCKED", "COMPLETED"] as const;

export const manufacturingPriorityValues = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

export const listManufacturingWorkOrdersQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum(manufacturingWorkOrderStatuses).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12)
});

export const createManufacturingWorkOrderStageSchema = z.object({
  name: z.string().trim().min(2).max(120),
  assignee: z.string().trim().min(2).max(120).optional(),
  notes: z.string().trim().min(1).max(500).optional(),
  orderIndex: z.number().int().min(0).default(0)
});

export const createManufacturingWorkOrderSchema = z.object({
  workOrderNo: z.string().trim().min(2).max(60),
  batchCode: z.string().trim().min(2).max(80),
  productName: z.string().trim().min(2).max(160),
  quantity: z.number().min(0).default(0),
  priority: z.enum(manufacturingPriorityValues).default("MEDIUM"),
  dueDate: z.string().datetime().optional(),
  notes: z.string().trim().min(1).max(1000).optional(),
  stages: z.array(createManufacturingWorkOrderStageSchema).min(1).max(10)
});

export const appendManufacturingWorkOrderStageSchema = z.object({
  name: z.string().trim().min(2).max(120),
  assignee: z.string().trim().min(2).max(120).optional(),
  notes: z.string().trim().min(1).max(500).optional()
});

export const updateManufacturingWorkOrderStatusSchema = z.object({
  status: z.enum(manufacturingWorkOrderStatuses)
});

export const updateManufacturingStageStatusSchema = z.object({
  status: z.enum(manufacturingStageStatuses),
  notes: z.string().trim().min(1).max(500).optional()
});

export const recordManufacturingOutputSchema = z.object({
  completedQuantity: z.number().positive(),
  notes: z.string().trim().min(1).max(500).optional()
});

export const manufacturingBomLineSchema = z.object({
  inventoryItemId: z.string().trim().min(1),
  sku: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(160),
  quantity: z.number().positive(),
  unitCost: z.number().min(0).default(0)
});

export const createProductionCostingSchema = z.object({
  materials: z.array(manufacturingBomLineSchema).min(1).max(50),
  laborCost: z.number().min(0).default(0),
  overheadCost: z.number().min(0).default(0),
  yieldPercent: z.number().min(0).max(100).default(100)
});

export type ManufacturingBomLineInput = z.infer<typeof manufacturingBomLineSchema>;
export type CreateProductionCostingInput = z.infer<typeof createProductionCostingSchema>;

export const exportManufacturingQuerySchema = listManufacturingWorkOrdersQuerySchema.extend({
  format: z.enum(["json", "csv"]).default("json")
});

export type ListManufacturingWorkOrdersQueryInput = z.infer<
  typeof listManufacturingWorkOrdersQuerySchema
>;
export type CreateManufacturingWorkOrderInput = z.infer<typeof createManufacturingWorkOrderSchema>;
export type AppendManufacturingWorkOrderStageInput = z.infer<
  typeof appendManufacturingWorkOrderStageSchema
>;
export type UpdateManufacturingWorkOrderStatusInput = z.infer<
  typeof updateManufacturingWorkOrderStatusSchema
>;
export type UpdateManufacturingStageStatusInput = z.infer<typeof updateManufacturingStageStatusSchema>;
export type RecordManufacturingOutputInput = z.infer<typeof recordManufacturingOutputSchema>;
export type ExportManufacturingQueryInput = z.infer<typeof exportManufacturingQuerySchema>;
