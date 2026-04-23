import { z } from "zod";

export const createWebinarSchema = z.object({
  title: z.string().trim().min(2).max(140),
  slug: z.string().trim().min(2).max(140),
  description: z.string().trim().min(1).max(1200).optional(),
  scheduledStartAt: z.string().datetime().optional(),
  scheduledEndAt: z.string().datetime().optional(),
  timezone: z.string().trim().min(2).max(80).default("Asia/Calcutta"),
  registrationMode: z.enum(["OPEN", "INVITE_ONLY", "CLOSED"]).default("OPEN"),
  capacity: z.number().int().min(1).max(100000).default(500),
  isPublic: z.boolean().default(true),
  recordingEnabled: z.boolean().default(true)
});

export const listWebinarsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum(["DRAFT", "SCHEDULED", "LIVE", "ON_DEMAND", "COMPLETED", "CANCELLED"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12)
});

export const exportWebinarsQuerySchema = listWebinarsQuerySchema.extend({
  format: z.enum(["json", "csv"]).default("json")
});

export const registerWebinarSchema = z.object({
  registrantName: z.string().trim().min(2).max(120),
  registrantEmail: z.string().trim().email(),
  company: z.string().trim().min(1).max(120).optional(),
  source: z.string().trim().min(2).max(80).default("WORKSPACE"),
  utmCampaign: z.string().trim().min(1).max(120).optional(),
  metadata: z.record(z.string(), z.unknown()).optional()
});

export const publicWebinarAccessSchema = z.object({
  tenant: z.string().trim().min(1).max(120)
});

export const joinWebinarSchema = z.object({
  role: z.enum(["HOST", "PANELIST", "ATTENDEE"]).default("HOST")
});

export const publicJoinWebinarSchema = z.object({
  registrantName: z.string().trim().min(2).max(120),
  registrantEmail: z.string().trim().email(),
  company: z.string().trim().min(1).max(120).optional()
});

export const startWebinarSessionSchema = z.object({
  title: z.string().trim().min(2).max(140),
  livekitRoomName: z.string().trim().min(2).max(140).optional(),
  summary: z.string().trim().min(1).max(2000).optional()
});

export const createWebinarReminderSchema = z.object({
  title: z.string().trim().min(2).max(140),
  channel: z.enum(["EMAIL", "SMS", "IN_APP"]).default("EMAIL"),
  audienceSegment: z.enum(["ALL_REGISTERED", "NOT_CHECKED_IN", "ATTENDED", "NO_SHOW"]).default("ALL_REGISTERED"),
  scheduledFor: z.string().datetime(),
  subject: z.string().trim().min(2).max(160).optional(),
  message: z.string().trim().min(10).max(2000)
});

export const endWebinarSessionSchema = z.object({
  summary: z.string().trim().min(1).max(4000).optional(),
  recordingUrl: z.string().trim().url().optional(),
  peakAttendees: z.number().int().min(0).max(100000).optional(),
  totalWatchMinutes: z.number().int().min(0).max(1000000).optional()
});

export const updateWebinarRegistrationSchema = z.object({
  status: z.enum(["REGISTERED", "CHECKED_IN", "ATTENDED", "NO_SHOW", "CANCELLED"]),
  watchMinutes: z.number().int().min(0).max(1000000).optional()
});

export const syncWebinarAttendanceSchema = z.object({
  registrationId: z.string().trim().min(1).optional(),
  registrantEmail: z.string().trim().email().optional(),
  watchMinutes: z.number().int().min(0).max(1000000).default(0),
  status: z.enum(["CHECKED_IN", "ATTENDED", "NO_SHOW"]).default("ATTENDED")
}).refine((value) => Boolean(value.registrationId || value.registrantEmail), {
  message: "Registration id or registrant email is required.",
  path: ["registrationId"]
});

export type CreateWebinarInput = z.infer<typeof createWebinarSchema>;
export type ListWebinarsQueryInput = z.infer<typeof listWebinarsQuerySchema>;
export type ExportWebinarsQueryInput = z.infer<typeof exportWebinarsQuerySchema>;
export type RegisterWebinarInput = z.infer<typeof registerWebinarSchema>;
export type JoinWebinarInput = z.infer<typeof joinWebinarSchema>;
export type PublicJoinWebinarInput = z.infer<typeof publicJoinWebinarSchema>;
export type StartWebinarSessionInput = z.infer<typeof startWebinarSessionSchema>;
export type CreateWebinarReminderInput = z.infer<typeof createWebinarReminderSchema>;
export type EndWebinarSessionInput = z.infer<typeof endWebinarSessionSchema>;
export type UpdateWebinarRegistrationInput = z.infer<typeof updateWebinarRegistrationSchema>;
export type SyncWebinarAttendanceInput = z.infer<typeof syncWebinarAttendanceSchema>;
