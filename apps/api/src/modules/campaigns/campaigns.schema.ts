import { z } from "zod";

const campaignStatusSchema = z.enum(["DRAFT", "SCHEDULED", "ACTIVE", "PAUSED", "SENT", "ARCHIVED"]);
const campaignChannelSchema = z.enum(["EMAIL", "SMS", "WHATSAPP", "PUSH"]);

export const listCampaignsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: campaignStatusSchema.optional(),
  channel: campaignChannelSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12)
});

export const createCampaignMessageSchema = z.object({
  subject: z.string().trim().min(2).max(160),
  body: z.string().trim().min(10).max(5000),
  channel: campaignChannelSchema.default("EMAIL"),
  sortOrder: z.number().int().min(0).max(100000).default(0)
});

export const createCampaignSchema = z.object({
  name: z.string().trim().min(3).max(160),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/),
  objective: z.string().trim().max(500).optional(),
  audience: z.string().trim().max(500).optional(),
  channel: campaignChannelSchema.default("EMAIL"),
  status: campaignStatusSchema.default("DRAFT"),
  scheduledAt: z.string().datetime().optional()
});

export const updateCampaignSchema = createCampaignSchema.partial();

export const updateCampaignStatusSchema = z.object({
  status: campaignStatusSchema,
  sentAt: z.string().datetime().optional(),
  openRate: z.number().min(0).max(100).optional(),
  clickRate: z.number().min(0).max(100).optional()
});

export const syncCampaignAudienceSchema = z.object({
  mode: z.enum(["AUTO", "USERS"]).default("AUTO"),
  userIds: z.array(z.string().trim().min(1)).max(500).optional()
});

export const launchCampaignSchema = z.object({
  markSent: z.boolean().default(true)
});

export const exportCampaignsQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export const campaignsOpsQueueQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(12)
});

export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;
export type UpdateCampaignInput = z.infer<typeof updateCampaignSchema>;
export type CreateCampaignMessageInput = z.infer<typeof createCampaignMessageSchema>;
export type UpdateCampaignStatusInput = z.infer<typeof updateCampaignStatusSchema>;
export type ListCampaignsQueryInput = z.infer<typeof listCampaignsQuerySchema>;
export type SyncCampaignAudienceInput = z.infer<typeof syncCampaignAudienceSchema>;
export type LaunchCampaignInput = z.infer<typeof launchCampaignSchema>;
export type ExportCampaignsQueryInput = z.infer<typeof exportCampaignsQuerySchema>;
export type CampaignsOpsQueueQueryInput = z.infer<typeof campaignsOpsQueueQuerySchema>;
