import { z } from "zod";

export const createTimesheetEntrySchema = z.object({
  projectId: z.string().trim().min(1).optional(),
  workDate: z.string().datetime(),
  hours: z.number().min(0.25).max(24),
  description: z.string().trim().min(3).max(1000),
  billable: z.boolean().default(true)
});

export const createTimesheetPeriodSchema = z.object({
  key: z.string().trim().min(10).max(10)
});

export const updateTimesheetStatusSchema = z.object({
  status: z.enum(["SUBMITTED", "APPROVED", "REJECTED"])
});

export const updateTimesheetPeriodStatusSchema = z.object({
  status: z.enum(["OPEN", "LOCKED"])
});

export const queueTimesheetReminderSchema = z.object({
  note: z.string().trim().max(240).optional()
});

export const syncTimesheetPeriodSchema = z.object({
  target: z.enum(["PAYROLL", "PROJECT_BILLING"])
});

export const listTimesheetQuerySchema = z.object({
  status: z.enum(["SUBMITTED", "APPROVED", "REJECTED"]).optional(),
  billable: z.enum(["true", "false"]).optional(),
  scope: z.enum(["self", "team", "all"]).default("self"),
  userId: z.string().trim().min(1).optional(),
  q: z.string().trim().max(120).optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional()
});

export const exportTimesheetQuerySchema = listTimesheetQuerySchema.extend({
  format: z.enum(["csv", "json"]).default("csv")
});

export type CreateTimesheetEntryInput = z.infer<typeof createTimesheetEntrySchema>;
export type CreateTimesheetPeriodInput = z.infer<typeof createTimesheetPeriodSchema>;
export type UpdateTimesheetStatusInput = z.infer<typeof updateTimesheetStatusSchema>;
export type UpdateTimesheetPeriodStatusInput = z.infer<typeof updateTimesheetPeriodStatusSchema>;
export type QueueTimesheetReminderInput = z.infer<typeof queueTimesheetReminderSchema>;
export type SyncTimesheetPeriodInput = z.infer<typeof syncTimesheetPeriodSchema>;
export type ListTimesheetQueryInput = z.infer<typeof listTimesheetQuerySchema>;
export type ExportTimesheetQueryInput = z.infer<typeof exportTimesheetQuerySchema>;
