import { z } from "zod";

const storeProductStatusSchema = z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]);
const storeOrderStatusSchema = z.enum(["PENDING", "PAID", "SHIPPED", "DELIVERED", "CANCELLED"]);

export const createStoreProductSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).optional(),
  price: z.number().int().min(0),
  currency: z.string().trim().min(2).max(10).default("USD"),
  inventoryCount: z.number().int().min(0).default(0),
  status: storeProductStatusSchema.default("DRAFT")
});

export const updateStoreProductSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(1000).optional(),
  price: z.number().int().min(0).optional(),
  currency: z.string().trim().min(2).max(10).optional(),
  inventoryCount: z.number().int().min(0).optional(),
  status: storeProductStatusSchema.optional()
});

export const createStoreOrderSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  customerEmail: z.string().trim().email(),
  items: z.array(z.object({
    productId: z.string().trim().min(1),
    quantity: z.number().int().min(1)
  })).min(1),
  status: storeOrderStatusSchema.default("PENDING")
});

export const updateStoreOrderStatusSchema = z.object({
  status: storeOrderStatusSchema
});

export type CreateStoreProductInput = z.infer<typeof createStoreProductSchema>;
export type UpdateStoreProductInput = z.infer<typeof updateStoreProductSchema>;
export type CreateStoreOrderInput = z.infer<typeof createStoreOrderSchema>;
export type UpdateStoreOrderStatusInput = z.infer<typeof updateStoreOrderStatusSchema>;
