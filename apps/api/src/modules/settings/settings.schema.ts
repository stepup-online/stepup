import { z } from "zod";

export const companySettingsSchema = z.object({
  name: z.string().min(2).max(120)
});

export const createTenantApiKeySchema = z.object({
  name: z.string().trim().min(2).max(120),
  scopes: z.array(z.string().trim().min(2).max(120)).default([]),
  expiresAt: z.string().datetime().optional()
});

export const revokeTenantApiKeySchema = z.object({
  revoked: z.boolean().default(true)
});

export const createTenantWebhookSchema = z.object({
  name: z.string().trim().min(2).max(120),
  url: z.string().trim().url(),
  eventKey: z.string().trim().min(2).max(120),
  secretPreview: z.string().trim().max(120).optional()
});

export const updateTenantWebhookStatusSchema = z.object({
  status: z.enum(["ACTIVE", "PAUSED"])
});

export const settingsExportQuerySchema = z.object({
  format: z.enum(["json", "txt", "csv"]).default("json")
});

export const settingsPolicySchema = z.object({
  requireMfa: z.boolean().default(false),
  sessionTimeoutMinutes: z.number().int().min(15).max(1440).default(60),
  allowedIpRanges: z.array(z.string()).max(20).default([])
});

export type CompanySettingsInput = z.infer<typeof companySettingsSchema>;
export type SettingsPolicyInput = z.infer<typeof settingsPolicySchema>;
export type CreateTenantApiKeyInput = z.infer<typeof createTenantApiKeySchema>;
export type RevokeTenantApiKeyInput = z.infer<typeof revokeTenantApiKeySchema>;
export type CreateTenantWebhookInput = z.infer<typeof createTenantWebhookSchema>;
export type UpdateTenantWebhookStatusInput = z.infer<typeof updateTenantWebhookStatusSchema>;
export type SettingsExportQueryInput = z.infer<typeof settingsExportQuerySchema>;
