import { z } from "zod";

export const registerMobileDeviceSchema = z.object({
  label: z.string().trim().min(2).max(120),
  platform: z.enum(["ANDROID", "IOS", "WEB"]),
  appVersion: z.string().trim().max(40).optional(),
  pushToken: z.string().trim().max(400).optional()
});

export const updateMobileDeviceStatusSchema = z.object({
  status: z.enum(["ACTIVE", "PAUSED", "DISABLED"])
});

export const updateMobileNotificationStatusSchema = z.object({
  status: z.enum(["UNREAD", "READ", "ARCHIVED"])
});

export const mobileExportQuerySchema = z.object({
  format: z.enum(["json", "txt", "csv"]).default("json")
});

export const mobileHeartbeatSchema = z.object({
  appVersion: z.string().trim().max(40).optional(),
  batteryLevel: z.number().min(0).max(100).optional(),
  networkType: z.string().trim().max(20).optional()
});

export const mobileBatchSchema = z.object({
  operations: z.array(z.object({
    op: z.enum(["mark_read", "archive", "delete_device"]),
    id: z.string().trim().min(1)
  })).min(1).max(50)
});

export const mobileRuntimeConfigSchema = z.object({
  platform: z.enum(["ANDROID", "IOS", "WEB"])
});

export const mobileDeeplinkSchema = z.object({
  url: z.string().trim().min(1).max(800),
  context: z.record(z.unknown()).optional()
});

export type RegisterMobileDeviceInput = z.infer<typeof registerMobileDeviceSchema>;
export type UpdateMobileDeviceStatusInput = z.infer<typeof updateMobileDeviceStatusSchema>;
export type UpdateMobileNotificationStatusInput = z.infer<typeof updateMobileNotificationStatusSchema>;
export type MobileExportQueryInput = z.infer<typeof mobileExportQuerySchema>;
export type MobileHeartbeatInput = z.infer<typeof mobileHeartbeatSchema>;
export type MobileBatchInput = z.infer<typeof mobileBatchSchema>;
export type MobileRuntimeConfigInput = z.infer<typeof mobileRuntimeConfigSchema>;
export type MobileDeeplinkInput = z.infer<typeof mobileDeeplinkSchema>;

export const mobileTelemetrySchema = z.object({
  event: z.string().trim().min(1).max(120),
  timestamp: z.string().datetime(),
  properties: z.record(z.unknown()).optional()
});

export const mobileCrashReportSchema = z.object({
  error: z.string().trim().min(1).max(500),
  stack: z.string().trim().max(5000).optional(),
  sessionState: z.record(z.unknown()).optional()
});

export type MobileTelemetryInput = z.infer<typeof mobileTelemetrySchema>;
export type MobileCrashReportInput = z.infer<typeof mobileCrashReportSchema>;
