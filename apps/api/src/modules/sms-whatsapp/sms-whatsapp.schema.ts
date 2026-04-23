import { z } from "zod";

const channelSchema = z.enum(["SMS", "WHATSAPP"]);
const statusSchema = z.enum(["DRAFT", "SCHEDULED", "ACTIVE", "PAUSED", "SENT", "ARCHIVED"]);

export const listSmsWhatsAppCampaignsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: statusSchema.optional(),
  channel: channelSchema.optional()
});

export const createSmsWhatsAppCampaignSchema = z.object({
  name: z.string().trim().min(3).max(160),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/),
  channel: channelSchema.default("SMS"),
  audience: z.string().trim().max(500).optional(),
  templateName: z.string().trim().max(120).optional(),
  messageBody: z.string().trim().min(5).max(5000),
  status: statusSchema.default("DRAFT"),
  scheduledAt: z.string().datetime().optional()
});

export const updateSmsWhatsAppCampaignSchema = createSmsWhatsAppCampaignSchema.partial();

export const updateSmsWhatsAppCampaignStatusSchema = z.object({
  status: statusSchema,
  deliveredCount: z.number().int().min(0).max(100000000).optional(),
  failedCount: z.number().int().min(0).max(100000000).optional()
});

export const createSmsWhatsAppTemplateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  channel: channelSchema.default("SMS"),
  body: z.string().trim().min(5).max(5000),
  variables: z.array(z.string().trim().min(1).max(80)).default([])
});

export const updateSmsWhatsAppTemplateSchema = createSmsWhatsAppTemplateSchema.partial();

export const sendCampaignSchema = z.object({
  testNumbers: z.array(z.string().trim().min(8).max(20)).default([]),
  dryRun: z.boolean().default(true)
});

export const campaignDeliveryQuerySchema = z.object({
  campaignId: z.string().trim().min(1).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12)
});

export type CreateSmsWhatsAppCampaignInput = z.infer<typeof createSmsWhatsAppCampaignSchema>;
export type UpdateSmsWhatsAppCampaignInput = z.infer<typeof updateSmsWhatsAppCampaignSchema>;
export type UpdateSmsWhatsAppCampaignStatusInput = z.infer<typeof updateSmsWhatsAppCampaignStatusSchema>;
export type ListSmsWhatsAppCampaignsQueryInput = z.infer<typeof listSmsWhatsAppCampaignsQuerySchema>;
export type CreateSmsWhatsAppTemplateInput = z.infer<typeof createSmsWhatsAppTemplateSchema>;
export type UpdateSmsWhatsAppTemplateInput = z.infer<typeof updateSmsWhatsAppTemplateSchema>;
export type SendCampaignInput = z.infer<typeof sendCampaignSchema>;
export type CampaignDeliveryQueryInput = z.infer<typeof campaignDeliveryQuerySchema>;
