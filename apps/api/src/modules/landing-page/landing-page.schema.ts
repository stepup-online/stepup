import { z } from "zod";

export const landingPageStatusSchema = z.enum(["DRAFT", "PREVIEW", "PUBLISHED", "ARCHIVED"]);

export const publicLandingPageAccessSchema = z.object({
  tenant: z.string().trim().min(2).max(120)
});

export const listLandingPagesQuerySchema = z.object({
  q: z.string().trim().max(160).optional(),
  status: landingPageStatusSchema.optional()
});

export const createLandingPageBlockSchema = z.object({
  blockKey: z.string().trim().min(2).max(120),
  title: z.string().trim().max(160).optional(),
  sortOrder: z.number().int().min(0).max(100000).default(0),
  configJson: z.record(z.string(), z.unknown()).optional()
});

export const createLandingPageSchema = z.object({
  name: z.string().trim().min(3).max(160),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/),
  goal: z.string().trim().max(500).optional(),
  audience: z.string().trim().max(500).optional(),
  headline: z.string().trim().min(3).max(240),
  subheadline: z.string().trim().max(500).optional(),
  ctaLabel: z.string().trim().max(80).optional(),
  ctaUrl: z.string().trim().max(240).optional(),
  status: landingPageStatusSchema.default("DRAFT"),
  seoMeta: z.record(z.string(), z.unknown()).optional()
});

export const updateLandingPageSchema = createLandingPageSchema.partial();

export const exportLandingPagesQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export type CreateLandingPageInput = z.infer<typeof createLandingPageSchema>;
export type UpdateLandingPageInput = z.infer<typeof updateLandingPageSchema>;
export type CreateLandingPageBlockInput = z.infer<typeof createLandingPageBlockSchema>;
export type ListLandingPagesQuery = z.infer<typeof listLandingPagesQuerySchema>;
export type PublicLandingPageAccessInput = z.infer<typeof publicLandingPageAccessSchema>;
export type ExportLandingPagesQuery = z.infer<typeof exportLandingPagesQuerySchema>;
