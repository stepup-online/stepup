import { z } from "zod";

export const reportScheduleCadenceSchema = z.enum(["MANUAL", "DAILY", "WEEKLY", "MONTHLY"]);

const reportScheduleFields = {
  schedule: z.string().trim().min(2).max(120).optional(),
  scheduleEnabled: z.boolean().optional(),
  scheduleCadence: reportScheduleCadenceSchema.optional(),
  scheduleDayOfWeek: z.coerce.number().int().min(0).max(6).optional(),
  scheduleDayOfMonth: z.coerce.number().int().min(1).max(31).optional(),
  scheduleHour: z.coerce.number().int().min(0).max(23).optional(),
  scheduleMinute: z.coerce.number().int().min(0).max(59).optional(),
  scheduleTimezone: z.string().trim().min(2).max(80).optional(),
  scheduleAutoDeliver: z.boolean().optional(),
  scheduleStartDate: z.coerce.date().optional(),
  scheduleEndDate: z.coerce.date().optional(),
  allowedRecipientDomains: z.array(
    z.string().trim().min(3).max(80).regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i, "Invalid email domain.")
  ).max(32).optional(),
  approvalRequiredForDelivery: z.boolean().optional(),
  approvalRequiredForPublicShare: z.boolean().optional(),
  approvalEscalationEmails: z.array(z.string().trim().email()).max(32).optional(),
  publicShareRequireRecipientMatch: z.boolean().optional(),
  publicShareAllowedViewerEmails: z.array(z.string().trim().email()).max(64).optional()
};

const reportDefinitionShape = {
  name: z.string().trim().min(2).max(140),
  category: z.string().trim().min(2).max(80).default("OPERATIONS"),
  format: z.enum(["PDF", "CSV", "XLSX"]).default("PDF"),
  ...reportScheduleFields,
  recipients: z.array(z.string().trim().email()).max(64).optional(),
  definition: z.record(z.any())
};

function refineReportDefinitionSchema<T extends z.ZodTypeAny>(schema: T) {
  return schema.refine(
  (value) => !value.scheduleStartDate || !value.scheduleEndDate || value.scheduleEndDate >= value.scheduleStartDate,
  {
    message: "Schedule end date must be on or after the schedule start date.",
    path: ["scheduleEndDate"]
  }
  );
}

export const createReportDefinitionSchema = refineReportDefinitionSchema(z.object(reportDefinitionShape));

export const runReportSchema = z.object({
  outputFormat: z.enum(["PDF", "CSV", "XLSX"]).default("PDF")
});

export const listReportRunsQuerySchema = z.object({
  status: z.string().trim().min(2).max(40).optional(),
  reportId: z.string().trim().min(2).max(120).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

export const updateReportDefinitionSchema = refineReportDefinitionSchema(z.object(reportDefinitionShape).partial());
export const shareReportRunSchema = z.object({
  enabled: z.boolean().default(true),
  expiryHours: z.coerce.number().int().min(1).max(24 * 90).default(24 * 7),
  recipients: z.array(z.string().trim().email()).max(64).optional()
});
export const deliverReportRunSchema = z.object({
  recipients: z.array(z.string().trim().email()).max(64).optional()
});
export const verifySharedReportSchema = z.object({
  accessCode: z.string().trim().min(4).max(12),
  recipientEmail: z.string().trim().email().optional()
});

export type CreateReportDefinitionInput = z.infer<typeof createReportDefinitionSchema>;
export type RunReportInput = z.infer<typeof runReportSchema>;
export type ListReportRunsQueryInput = z.infer<typeof listReportRunsQuerySchema>;
export type UpdateReportDefinitionInput = z.infer<typeof updateReportDefinitionSchema>;
export type ShareReportRunInput = z.infer<typeof shareReportRunSchema>;
export type DeliverReportRunInput = z.infer<typeof deliverReportRunSchema>;
export type VerifySharedReportInput = z.infer<typeof verifySharedReportSchema>;
