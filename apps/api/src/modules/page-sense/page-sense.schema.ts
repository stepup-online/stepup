import { z } from "zod";

const pageSenseProjectStatusSchema = z.enum(["DRAFT", "ACTIVE", "PAUSED", "ARCHIVED"]);

export const createPageSenseSessionSchema = z.object({
  visitorId: z.string().trim().min(2).max(120),
  pagePath: z.string().trim().min(1).max(240),
  referrer: z.string().trim().max(240).optional(),
  deviceType: z.string().trim().max(80).optional(),
  browser: z.string().trim().max(80).optional(),
  country: z.string().trim().max(80).optional(),
  durationSeconds: z.number().int().min(0).max(86400).default(0),
  converted: z.boolean().default(false),
  notes: z.string().trim().max(500).optional()
});

export const createPageSenseProjectSchema = z.object({
  name: z.string().trim().min(3).max(160),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/),
  siteUrl: z.string().trim().min(5).max(240),
  trackingScriptKey: z.string().trim().max(120).optional(),
  status: pageSenseProjectStatusSchema.default("DRAFT"),
  sampleRate: z.number().min(0).max(1).default(1)
});

export const updatePageSenseProjectSchema = createPageSenseProjectSchema.partial();

export const updatePageSenseSessionSchema = createPageSenseSessionSchema.partial().extend({
  converted: z.boolean().optional()
});

export const exportPageSenseQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export type CreatePageSenseProjectInput = z.infer<typeof createPageSenseProjectSchema>;
export type UpdatePageSenseProjectInput = z.infer<typeof updatePageSenseProjectSchema>;
export type CreatePageSenseSessionInput = z.infer<typeof createPageSenseSessionSchema>;
export type UpdatePageSenseSessionInput = z.infer<typeof updatePageSenseSessionSchema>;
export type ExportPageSenseQueryInput = z.infer<typeof exportPageSenseQuerySchema>;
