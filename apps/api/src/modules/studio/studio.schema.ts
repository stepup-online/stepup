import { z } from "zod";

export const createStudioAppSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).optional(),
  screens: z.array(z.object({
    key: z.string().trim().min(1).max(80),
    title: z.string().trim().min(1).max(160),
    type: z.string().trim().min(1).max(80)
  })).max(30).default([]),
  dataSources: z.array(z.object({
    key: z.string().trim().min(1).max(80),
    type: z.string().trim().min(1).max(80)
  })).max(20).default([])
});

export const updateStudioAppSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  slug: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(1000).optional().nullable()
});

export const updateStudioAppStatusSchema = z.object({
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"])
});

export const createStudioScreenSchema = z.object({
  key: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(160),
  type: z.string().trim().min(1).max(80)
});

export const createStudioDataSourceSchema = z.object({
  key: z.string().trim().min(1).max(80),
  type: z.string().trim().min(1).max(80)
});

export const duplicateStudioAppSchema = z.object({
  name: z.string().trim().min(2).max(160),
  slug: z.string().trim().min(2).max(120)
});

export const exportStudioQuerySchema = z.object({
  format: z.enum(["csv", "json"]).default("json"),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional()
});

export const reorderScreensSchema = z.object({
  screenKeys: z.array(z.string().trim().min(1)).min(1)
});

export const studioAnalyticsSchema = z.object({
  period: z.enum(["day", "week", "month"]).default("week")
});

export type CreateStudioAppInput = z.infer<typeof createStudioAppSchema>;
export type UpdateStudioAppInput = z.infer<typeof updateStudioAppSchema>;
export type UpdateStudioAppStatusInput = z.infer<typeof updateStudioAppStatusSchema>;
export type CreateStudioScreenInput = z.infer<typeof createStudioScreenSchema>;
export type CreateStudioDataSourceInput = z.infer<typeof createStudioDataSourceSchema>;
export type DuplicateStudioAppInput = z.infer<typeof duplicateStudioAppSchema>;
export type ExportStudioQueryInput = z.infer<typeof exportStudioQuerySchema>;
export type ReorderScreensInput = z.infer<typeof reorderScreensSchema>;
export type StudioAnalyticsInput = z.infer<typeof studioAnalyticsSchema>;
