import { z } from "zod";

export const advertiserRegisterSchema = z.object({
  businessName: z.string().trim().min(2).max(160),
  email: z.string().trim().email(),
  phone: z.string().trim().min(8).max(32),
  gstin: z.string().trim().min(8).max(32).optional(),
  password: z.string().trim().min(8).max(120)
});

export const advertiserLoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().trim().min(8).max(120)
});

const adPlanSchema = z.enum(["BASIC", "STANDARD", "PREMIUM"]);

export const createAdSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(8).max(200),
  linkUrl: z.string().trim().url(),
  plan: adPlanSchema,
  imageUrl: z.string().trim().url().optional(),
  imageName: z.string().trim().min(1).max(160).optional(),
  imageContentType: z.string().trim().min(1).max(120).optional(),
  imageBase64: z.string().trim().min(1).optional()
});

export const updateAdSchema = z.object({
  title: z.string().trim().min(3).max(120).optional(),
  description: z.string().trim().min(8).max(200).optional(),
  linkUrl: z.string().trim().url().optional(),
  plan: adPlanSchema.optional(),
  status: z.enum(["PENDING_PAYMENT", "ACTIVE", "PAUSED", "EXPIRED"]).optional(),
  imageUrl: z.string().trim().url().optional(),
  imageName: z.string().trim().min(1).max(160).optional(),
  imageContentType: z.string().trim().min(1).max(120).optional(),
  imageBase64: z.string().trim().min(1).optional()
});

export const verifyAdPaymentSchema = z.object({
  razorpayOrderId: z.string().trim().min(1),
  razorpayPaymentId: z.string().trim().min(1),
  razorpaySignature: z.string().trim().min(1).optional()
});

export const trackAdEventSchema = z.object({
  source: z.string().trim().max(80).optional()
});

export const adminUpdateAdSchema = z.object({
  status: z.enum(["PENDING_PAYMENT", "ACTIVE", "PAUSED", "EXPIRED"]),
  extendDays: z.number().int().min(0).max(365).default(0)
});

export const adAnalyticsQuerySchema = z.object({
  period: z.enum(["day", "week", "month", "quarter"]).default("month")
});

export const creativeActionSchema = z.object({
  action: z.enum(["APPROVE", "REJECT", "REQUEST_REVISION"]),
  reason: z.string().trim().max(500).optional()
});

export const settlementQuerySchema = z.object({
  status: z.enum(["PENDING", "PAID", "FAILED", "REFUNDED"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12)
});

export type AdvertiserRegisterInput = z.infer<typeof advertiserRegisterSchema>;
export type AdvertiserLoginInput = z.infer<typeof advertiserLoginSchema>;
export type CreateAdInput = z.infer<typeof createAdSchema>;
export type UpdateAdInput = z.infer<typeof updateAdSchema>;
export type VerifyAdPaymentInput = z.infer<typeof verifyAdPaymentSchema>;
export type TrackAdEventInput = z.infer<typeof trackAdEventSchema>;
export type AdminUpdateAdInput = z.infer<typeof adminUpdateAdSchema>;
export type AdAnalyticsQueryInput = z.infer<typeof adAnalyticsQuerySchema>;
export type CreativeActionInput = z.infer<typeof creativeActionSchema>;
export type SettlementQueryInput = z.infer<typeof settlementQuerySchema>;
