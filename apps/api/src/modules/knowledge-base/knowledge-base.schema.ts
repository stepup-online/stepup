import { z } from "zod";

export const createArticleSchema = z.object({
  title: z.string().trim().min(3).max(180),
  slug: z.string().trim().min(3).max(180),
  summary: z.string().trim().max(300).optional(),
  body: z.string().trim().min(20).max(20000),
  category: z.string().trim().min(2).max(80).default("General"),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("DRAFT"),
  visibility: z.enum(["INTERNAL", "PUBLIC"]).default("INTERNAL")
});

export const updateArticleSchema = z.object({
  title: z.string().trim().min(3).max(180).optional(),
  summary: z.string().trim().max(300).optional(),
  body: z.string().trim().min(20).max(20000).optional(),
  category: z.string().trim().min(2).max(80).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
  visibility: z.enum(["INTERNAL", "PUBLIC"]).optional(),
  publishedAt: z.string().datetime().optional()
});

export const restoreArticleVersionSchema = z.object({
  versionId: z.string().trim().min(1)
});

export const exportKnowledgeBaseQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export const knowledgeBaseOpsQueueQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(12)
});

export const updateHelpCenterThemeSchema = z.object({
  brandName: z.string().trim().min(2).max(120),
  heroTitle: z.string().trim().min(6).max(180),
  heroDescription: z.string().trim().min(12).max(400),
  primaryColor: z.string().trim().regex(/^#(?:[0-9a-fA-F]{3}){1,2}$/),
  accentColor: z.string().trim().regex(/^#(?:[0-9a-fA-F]{3}){1,2}$/),
  supportLabel: z.string().trim().min(2).max(80),
  chatCtaLabel: z.string().trim().min(2).max(80)
});

export type CreateArticleInput = z.infer<typeof createArticleSchema>;
export type UpdateArticleInput = z.infer<typeof updateArticleSchema>;
export type RestoreArticleVersionInput = z.infer<typeof restoreArticleVersionSchema>;
export type ExportKnowledgeBaseQueryInput = z.infer<typeof exportKnowledgeBaseQuerySchema>;
export type KnowledgeBaseOpsQueueQueryInput = z.infer<typeof knowledgeBaseOpsQueueQuerySchema>;
export type UpdateHelpCenterThemeInput = z.infer<typeof updateHelpCenterThemeSchema>;
