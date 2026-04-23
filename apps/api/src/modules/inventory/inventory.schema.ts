import { z } from "zod";

export const createInventoryItemSchema = z.object({
  sku: z.string().trim().min(2).max(64),
  barcode: z.string().trim().min(4).max(120).optional(),
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().min(1).max(1000).optional(),
  category: z.string().trim().min(2).max(80).default("GENERAL"),
  unit: z.string().trim().min(1).max(20).default("PCS"),
  warehouse: z.string().trim().min(2).max(120).default("Main Warehouse"),
  location: z.string().trim().min(2).max(80).default("A-01"),
  reorderLevel: z.number().min(0).default(0),
  safetyStock: z.number().min(0).default(0),
  leadTimeDays: z.number().int().min(1).max(180).default(7),
  unitCost: z.number().min(0).default(0),
  salePrice: z.number().min(0).default(0),
  forecastDailyDemand: z.number().min(0).default(0)
});

export const listInventoryItemsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  warehouse: z.string().trim().max(120).optional(),
  lowStockOnly: z.coerce.boolean().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12)
});

export const createStockMovementSchema = z.object({
  inventoryItemId: z.string().trim().min(1),
  movementType: z.enum(["IN", "OUT", "ADJUSTMENT", "TRANSFER"]),
  quantity: z.number().positive(),
  reference: z.string().trim().min(1).max(120).optional(),
  notes: z.string().trim().min(1).max(1000).optional()
});

export const createInventoryTransferSchema = z.object({
  inventoryItemId: z.string().trim().min(1),
  quantity: z.number().positive(),
  targetWarehouse: z.string().trim().min(2).max(120),
  targetLocation: z.string().trim().min(1).max(80).optional(),
  reference: z.string().trim().min(1).max(120).optional(),
  notes: z.string().trim().min(1).max(1000).optional()
});

export const exportInventoryQuerySchema = listInventoryItemsQuerySchema.extend({
  format: z.enum(["json", "csv"]).default("json")
});

export const inventoryAvailabilityQuerySchema = z.object({
  quantity: z.coerce.number().positive().optional(),
  mode: z.enum(["OUT", "TRANSFER"]).default("OUT")
});

export const listInventoryReplenishmentQuerySchema = z.object({
  warehouse: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

export const inventoryExecutionSweepSchema = z.object({
  cycleCountCadenceDays: z.coerce.number().int().min(1).max(120).default(30)
});

export type CreateInventoryItemInput = z.infer<typeof createInventoryItemSchema>;
export type CreateStockMovementInput = z.infer<typeof createStockMovementSchema>;
export type CreateInventoryTransferInput = z.infer<typeof createInventoryTransferSchema>;
export type ListInventoryItemsQueryInput = z.infer<typeof listInventoryItemsQuerySchema>;
export type ExportInventoryQueryInput = z.infer<typeof exportInventoryQuerySchema>;
export type InventoryAvailabilityQueryInput = z.infer<typeof inventoryAvailabilityQuerySchema>;
export type ListInventoryReplenishmentQueryInput = z.infer<typeof listInventoryReplenishmentQuerySchema>;
export type InventoryExecutionSweepInput = z.infer<typeof inventoryExecutionSweepSchema>;

export const purchaseReceiptInventoryItemSchema = createInventoryItemSchema.extend({
  sku: z.string().trim().min(2).max(64),
  name: z.string().trim().min(2).max(160)
});

export type PurchaseReceiptInventoryItemInput = z.infer<
  typeof purchaseReceiptInventoryItemSchema
>;
