import { z } from "zod";

export const createGymPlanSchema = z.object({
  name: z.string().trim().min(2).max(160),
  durationDays: z.number().int().min(1).max(3650).default(30),
  price: z.number().min(0).default(0)
});

export const createGymMemberSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  phone: z.string().trim().min(6).max(40).optional(),
  email: z.string().trim().email().optional(),
  membershipId: z.string().trim().min(2).max(80),
  planId: z.string().trim().min(1).optional(),
  expiryDate: z.string().datetime().optional(),
  notes: z.string().trim().max(1000).optional()
});

export const createGymCheckInSchema = z.object({
  memberId: z.string().trim().min(1),
  notes: z.string().trim().max(500).optional()
});

export const updateGymPlanSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  durationDays: z.number().int().min(1).max(3650).optional(),
  price: z.number().min(0).optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional()
});

export const updateGymMemberSchema = z.object({
  fullName: z.string().trim().min(2).max(160).optional(),
  phone: z.string().trim().min(6).max(40).optional(),
  email: z.string().trim().email().optional(),
  membershipId: z.string().trim().min(2).max(80).optional(),
  planId: z.string().trim().min(1).optional().nullable(),
  expiryDate: z.string().datetime().optional().nullable(),
  notes: z.string().trim().max(1000).optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "EXPIRED"]).optional()
});

export const exportGymSuiteQuerySchema = z.object({
  format: z.enum(["json", "txt"]).default("json")
});

export const createGymInvoiceSchema = z.object({
  customerName: z.string().trim().min(2).max(160),
  customerEmail: z.string().trim().email().optional(),
  totalAmount: z.number().min(0).default(0),
  notes: z.string().trim().max(1000).optional(),
  items: z.array(z.object({
    description: z.string().trim().min(2).max(200),
    quantity: z.number().positive().default(1),
    unitPrice: z.number().min(0).default(0)
  })).min(1).max(50)
});

export const createGymInventorySchema = z.object({
  sku: z.string().trim().min(2).max(64),
  name: z.string().trim().min(2).max(160),
  category: z.string().trim().min(2).max(80).default("GYM_EQUIPMENT"),
  unit: z.string().trim().min(1).max(20).default("PCS"),
  warehouse: z.string().trim().min(2).max(120).default("Gym Warehouse"),
  location: z.string().trim().min(2).max(80).default("A-01"),
  reorderLevel: z.number().min(0).default(0),
  unitCost: z.number().min(0).default(0),
  salePrice: z.number().min(0).default(0)
});

export const createGymSessionSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(1000).optional(),
  startAt: z.string().datetime(),
  endAt: z.string().datetime(),
  location: z.string().trim().max(120).optional(),
  memberIds: z.array(z.string().trim().min(1)).optional()
});

export type CreateGymPlanInput = z.infer<typeof createGymPlanSchema>;
export type CreateGymMemberInput = z.infer<typeof createGymMemberSchema>;
export type CreateGymCheckInInput = z.infer<typeof createGymCheckInSchema>;
export type UpdateGymPlanInput = z.infer<typeof updateGymPlanSchema>;
export type UpdateGymMemberInput = z.infer<typeof updateGymMemberSchema>;
export type ExportGymSuiteQuery = z.infer<typeof exportGymSuiteQuerySchema>;
export type CreateGymInvoiceInput = z.infer<typeof createGymInvoiceSchema>;
export type CreateGymInventoryInput = z.infer<typeof createGymInventorySchema>;
export type CreateGymSessionInput = z.infer<typeof createGymSessionSchema>;
