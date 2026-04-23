import { z } from "zod";

const platformSchema = z.enum(["INSTAGRAM", "FACEBOOK", "LINKEDIN", "X", "YOUTUBE"]);
const accountStatusSchema = z.enum(["CONNECTED", "PAUSED", "DISCONNECTED"]);
const postStatusSchema = z.enum(["DRAFT", "SCHEDULED", "PUBLISHED", "ARCHIVED"]);

export const createSocialMediaAccountSchema = z.object({
  platform: platformSchema,
  accountName: z.string().trim().min(2).max(160),
  handle: z.string().trim().min(2).max(120),
  status: accountStatusSchema.default("CONNECTED"),
  followerCount: z.number().int().min(0).max(100000000).default(0)
});

export const createSocialMediaPostSchema = z.object({
  accountId: z.string().trim().min(1),
  title: z.string().trim().min(2).max(160),
  caption: z.string().trim().min(5).max(5000),
  status: postStatusSchema.default("DRAFT"),
  scheduledAt: z.string().datetime().optional(),
  mediaUrls: z.array(z.string().url()).optional()
});

export const updateSocialMediaPostSchema = createSocialMediaPostSchema.partial().omit({ accountId: true });

export const updateSocialMediaPostStatusSchema = z.object({
  status: postStatusSchema,
  likes: z.number().int().min(0).max(100000000).optional(),
  comments: z.number().int().min(0).max(100000000).optional(),
  shares: z.number().int().min(0).max(100000000).optional()
});

export const exportSocialMediaQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export const socialMediaOpsQueueQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(12)
});

export type CreateSocialMediaAccountInput = z.infer<typeof createSocialMediaAccountSchema>;
export type CreateSocialMediaPostInput = z.infer<typeof createSocialMediaPostSchema>;
export type UpdateSocialMediaPostInput = z.infer<typeof updateSocialMediaPostSchema>;
export type UpdateSocialMediaPostStatusInput = z.infer<typeof updateSocialMediaPostStatusSchema>;
export type ExportSocialMediaQueryInput = z.infer<typeof exportSocialMediaQuerySchema>;
export type SocialMediaOpsQueueQueryInput = z.infer<typeof socialMediaOpsQueueQuerySchema>;

export const createSocialMediaCampaignSchema = z.object({
  name: z.string().trim().min(2).max(160),
  goal: z.string().trim().max(500).optional(),
  postIds: z.array(z.string().trim().min(1)).max(50).default([])
});

export const updateSocialMediaCampaignSchema = createSocialMediaCampaignSchema.partial().extend({
  id: z.string().trim().min(1)
});

export const listSocialMediaCalendarQuerySchema = z.object({
  month: z.coerce.number().int().min(1).max(12).default(new Date().getMonth() + 1),
  year: z.coerce.number().int().min(2020).max(2100).default(new Date().getFullYear())
});

export type CreateSocialMediaCampaignInput = z.infer<typeof createSocialMediaCampaignSchema>;
export type UpdateSocialMediaCampaignInput = z.infer<typeof updateSocialMediaCampaignSchema>;
export type ListSocialMediaCalendarQueryInput = z.infer<typeof listSocialMediaCalendarQuerySchema>;
