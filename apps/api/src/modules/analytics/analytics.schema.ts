import { z } from "zod";

export const createDashboardSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(1).max(600).optional(),
  isPublic: z.boolean().default(false),
  refreshRate: z.number().int().min(30).max(86400).default(300),
  filters: z.array(z.record(z.any())).optional(),
  layout: z.array(z.record(z.any())).optional()
});

export const updateDashboardSchema = createDashboardSchema.partial();

const widgetBaseSchema = z.object({
  type: z.string().trim().min(2).max(40),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(400).optional(),
  metricKey: z.string().trim().max(80).optional(),
  unit: z.string().trim().max(40).optional(),
  orderIndex: z.number().int().min(0).max(1000).optional(),
  isHidden: z.boolean().optional(),
  queryConfig: z.record(z.any()).optional(),
  chartConfig: z.record(z.any()).optional(),
  position: z.record(z.any()).optional(),
  refreshRate: z.number().int().min(30).max(86400).optional()
});

export const createWidgetSchema = widgetBaseSchema.extend({
  dashboardId: z.string().trim().min(1)
});

export const updateWidgetSchema = widgetBaseSchema.partial();

export const listWidgetsQuerySchema = z.object({
  dashboardId: z.string().trim().min(1).optional()
});

export const askAnalyticsSchema = z.object({
  question: z.string().trim().min(4).max(400)
});

export const exportAnalyticsQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export type CreateDashboardInput = z.infer<typeof createDashboardSchema>;
export type UpdateDashboardInput = z.infer<typeof updateDashboardSchema>;
export type CreateWidgetInput = z.infer<typeof createWidgetSchema>;
export type UpdateWidgetInput = z.infer<typeof updateWidgetSchema>;
export type ListWidgetsQueryInput = z.infer<typeof listWidgetsQuerySchema>;
export type AskAnalyticsInput = z.infer<typeof askAnalyticsSchema>;
export type ExportAnalyticsQueryInput = z.infer<typeof exportAnalyticsQuerySchema>;
