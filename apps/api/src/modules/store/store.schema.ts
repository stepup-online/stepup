import { z } from "zod";

export const StoreProductSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
  price: z.number().min(0),
  sku: z.string().optional(),
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).default("DRAFT"),
});

export const StoreOrderSchema = z.object({
  customerEmail: z.string().email().optional(),
  totalAmount: z.number().min(0),
  items: z.array(z.object({
    productId: z.string(),
    quantity: z.number().min(1),
    unitPrice: z.number().min(0),
  })),
});
