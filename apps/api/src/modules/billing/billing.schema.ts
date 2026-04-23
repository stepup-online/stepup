import { z } from "zod";

export const billingStatusValues = ["DRAFT", "ACTIVE", "ARCHIVED"] as const;
export const billingIntervals = ["Monthly", "Quarterly", "Annual", "One-time"] as const;

export const listBillingPlansQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum(billingStatusValues).optional(),
  interval: z.enum(billingIntervals).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12)
});

export const exportBillingQuerySchema = z.object({
  format: z.enum(["csv", "json"]).default("json"),
  q: z.string().trim().max(120).optional(),
  status: z.enum(billingStatusValues).optional(),
  interval: z.enum(billingIntervals).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50)
});

export const billingOpsQuerySchema = z.object({
  status: z.enum(billingStatusValues).optional()
});

export const createBillingPlanSchema = z.object({
  name: z.string().trim().min(2).max(120),
  interval: z.enum(billingIntervals),
  price: z.number().min(0).default(0),
  subscribers: z.number().int().min(0).default(0),
  status: z.enum(billingStatusValues).default("DRAFT"),
  dunningReminderDays: z.array(z.number().int().min(0).max(90)).max(10).default([0, 3, 7]),
  dunningGraceDays: z.number().int().min(0).max(90).default(3),
  dunningCancelAfterDays: z.number().int().min(1).max(180).optional()
});

export const updateBillingPlanStatusSchema = z.object({
  status: z.enum(billingStatusValues)
});

export const updateBillingPlanSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  interval: z.enum(billingIntervals).optional(),
  price: z.number().min(0).optional(),
  subscribers: z.number().int().min(0).optional(),
  status: z.enum(billingStatusValues).optional(),
  dunningReminderDays: z.array(z.number().int().min(0).max(90)).max(10).optional(),
  dunningGraceDays: z.number().int().min(0).max(90).optional(),
  dunningCancelAfterDays: z.number().int().min(1).max(180).nullable().optional()
});

export const billingSubscriptionStatusValues = ["TRIAL", "ACTIVE", "PAST_DUE", "CANCELLED"] as const;

export const createBillingSubscriptionSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  customerEmail: z.string().trim().email(),
  seats: z.number().int().min(1).max(1000).default(1),
  status: z.enum(billingSubscriptionStatusValues).default("TRIAL"),
  renewsAt: z.string().datetime().optional()
});

export const updateBillingSubscriptionSchema = z.object({
  seats: z.number().int().min(1).max(1000).optional(),
  status: z.enum(billingSubscriptionStatusValues).optional(),
  renewsAt: z.string().datetime().nullable().optional()
});

export const renewBillingSubscriptionSchema = z.object({
  effectiveAt: z.string().datetime().optional()
});

export const createBillingCollectionLinkSchema = z.object({
  expiresInDays: z.number().int().min(1).max(30).default(7)
});

export const revenueRecognitionSchema = z.object({
  recognizedThrough: z.string().datetime().optional(),
  overrideAmount: z.number().min(0).optional()
});

export const subscriptionLifecycleSchema = z.object({
  action: z.enum(["CANCEL", "SUSPEND", "REACTIVATE", "CONVERT_TRIAL"]),
  reason: z.string().trim().max(500).optional()
});

export const cloneBillingPlanSchema = z.object({
  name: z.string().trim().min(2).max(120)
});

export type ListBillingPlansQueryInput = z.infer<typeof listBillingPlansQuerySchema>;
export type ExportBillingQueryInput = z.infer<typeof exportBillingQuerySchema>;
export type BillingOpsQueryInput = z.infer<typeof billingOpsQuerySchema>;
export type CreateBillingPlanInput = z.infer<typeof createBillingPlanSchema>;
export type UpdateBillingPlanStatusInput = z.infer<typeof updateBillingPlanStatusSchema>;
export type UpdateBillingPlanInput = z.infer<typeof updateBillingPlanSchema>;
export type CreateBillingSubscriptionInput = z.infer<typeof createBillingSubscriptionSchema>;
export type UpdateBillingSubscriptionInput = z.infer<typeof updateBillingSubscriptionSchema>;
export type RenewBillingSubscriptionInput = z.infer<typeof renewBillingSubscriptionSchema>;
export type CreateBillingCollectionLinkInput = z.infer<typeof createBillingCollectionLinkSchema>;
export type RevenueRecognitionInput = z.infer<typeof revenueRecognitionSchema>;
export type SubscriptionLifecycleInput = z.infer<typeof subscriptionLifecycleSchema>;
export type CloneBillingPlanInput = z.infer<typeof cloneBillingPlanSchema>;
