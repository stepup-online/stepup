import { z } from "zod";

export const createRestaurantTableSchema = z.object({
  tableNumber: z.string().trim().min(1).max(40),
  area: z.string().trim().max(80).optional(),
  capacity: z.number().int().min(1).max(20).default(2)
});

export const createRestaurantMenuItemSchema = z.object({
  name: z.string().trim().min(2).max(160),
  category: z.string().trim().max(80).optional(),
  price: z.number().min(0).default(0),
  isVegetarian: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
  prepStation: z.string().trim().max(80).optional()
});

export const createRestaurantOrderSchema = z.object({
  orderNo: z.string().trim().min(2).max(80),
  tableId: z.string().trim().min(1),
  guestName: z.string().trim().max(160).optional(),
  covers: z.number().int().min(1).max(20).default(1),
  notes: z.string().trim().max(1000).optional()
});

export const addRestaurantOrderItemSchema = z.object({
  menuItemId: z.string().trim().min(1),
  quantity: z.number().int().min(1).max(50).default(1),
  notes: z.string().trim().max(500).optional()
});

export const updateRestaurantOrderStatusSchema = z.object({
  status: z.enum(["OPEN", "KOT", "SERVED", "CLOSED", "CANCELLED"]),
  paymentStatus: z.enum(["UNPAID", "PARTIAL", "PAID"]).optional(),
  notes: z.string().trim().max(1000).optional()
});

export const collectRestaurantPaymentSchema = z.object({
  paymentStatus: z.enum(["PARTIAL", "PAID"]),
  notes: z.string().trim().max(1000).optional()
});

export type CreateRestaurantTableInput = z.infer<typeof createRestaurantTableSchema>;
export type CreateRestaurantMenuItemInput = z.infer<typeof createRestaurantMenuItemSchema>;
export type CreateRestaurantOrderInput = z.infer<typeof createRestaurantOrderSchema>;
export type AddRestaurantOrderItemInput = z.infer<typeof addRestaurantOrderItemSchema>;
export type UpdateRestaurantOrderStatusInput = z.infer<typeof updateRestaurantOrderStatusSchema>;
export type CollectRestaurantPaymentInput = z.infer<typeof collectRestaurantPaymentSchema>;
