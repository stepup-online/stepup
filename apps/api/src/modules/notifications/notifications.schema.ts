import { z } from "zod";

export const createNotificationSchema = z.object({
  title: z.string().trim().min(2).max(120),
  body: z.string().trim().min(2).max(800),
  type: z.enum(["INFO", "SUCCESS", "WARNING", "ACTION"]).default("INFO"),
  category: z.string().trim().min(2).max(80).default("GENERAL"),
  actionLabel: z.string().trim().min(1).max(80).optional(),
  actionUrl: z.string().trim().min(1).max(240).optional(),
  sourceType: z.string().trim().min(1).max(80).optional(),
  sourceId: z.string().trim().min(1).max(120).optional(),
  broadcastToAll: z.boolean().default(false),
  userIds: z.array(z.string().trim().min(1)).max(100).optional()
});

export const updateNotificationPreferenceSchema = z.object({
  category: z.string().trim().min(1).max(80),
  emailEnabled: z.boolean().default(true),
  pushEnabled: z.boolean().default(true),
  inAppEnabled: z.boolean().default(true),
  digestFrequency: z.enum(["IMMEDIATE", "DAILY", "WEEKLY"]).default("IMMEDIATE")
});

export const bulkUpdatePreferencesSchema = z.object({
  preferences: z.array(updateNotificationPreferenceSchema).max(50)
});

export type CreateNotificationInput = z.infer<typeof createNotificationSchema>;
export type UpdateNotificationPreferenceInput = z.infer<typeof updateNotificationPreferenceSchema>;
export type BulkUpdatePreferencesInput = z.infer<typeof bulkUpdatePreferencesSchema>;
