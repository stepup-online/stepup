import { z } from "zod";

export const recipientSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email()
});

export const createSignRequestSchema = z.object({
  title: z.string().trim().min(2).max(160),
  documentName: z.string().trim().min(2).max(160),
  documentUrl: z.string().trim().url().optional(),
  message: z.string().trim().max(1000).optional(),
  expiresAt: z.string().datetime().optional(),
  recipients: z.array(recipientSchema).min(1).max(20)
});

export const updateSignRequestStatusSchema = z.object({
  status: z.enum(["DRAFT", "SENT", "SIGNED", "EXPIRED", "CANCELLED"])
});

export const signRecipientSchema = z.object({
  status: z.enum(["PENDING", "SIGNED", "DECLINED"]),
  signatureData: z.string().trim().min(10).max(300000).optional()
});

export const signReminderSchema = z.object({
  recipientId: z.string().trim().min(1).optional(),
  note: z.string().trim().max(500).optional()
});

export const signExportQuerySchema = z.object({
  format: z.enum(["json", "txt"]).default("json")
});

export const signSuiteExportQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export type CreateSignRequestInput = z.infer<typeof createSignRequestSchema>;
export type UpdateSignRequestStatusInput = z.infer<typeof updateSignRequestStatusSchema>;
export type SignRecipientInput = z.infer<typeof signRecipientSchema>;
export type SignReminderInput = z.infer<typeof signReminderSchema>;
export type SignExportQueryInput = z.infer<typeof signExportQuerySchema>;
export type SignSuiteExportQueryInput = z.infer<typeof signSuiteExportQuerySchema>;
