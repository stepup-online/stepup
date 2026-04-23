import { z } from "zod";

export const createAttendanceSchema = z.object({
  employeeId: z.string().trim().min(1),
  employeeName: z.string().trim().min(2).max(160),
  workDate: z.string().datetime(),
  checkInAt: z.string().datetime().optional(),
  checkOutAt: z.string().datetime().optional(),
  shiftId: z.string().trim().min(1).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  status: z.enum(["PRESENT", "ABSENT", "LATE", "HALF_DAY", "WFH"]).default("PRESENT"),
  source: z.enum(["WEB", "MOBILE", "QR", "BIOMETRIC"]).default("WEB")
});

export const updateAttendanceSchema = z.object({
  status: z.enum(["PRESENT", "ABSENT", "LATE", "HALF_DAY", "WFH"]),
  checkInAt: z.string().datetime().optional(),
  checkOutAt: z.string().datetime().optional(),
  shiftId: z.string().trim().min(1).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional()
});

export const createAttendanceShiftSchema = z.object({
  name: z.string().trim().min(2).max(160),
  startTime: z.string().trim().min(3).max(16),
  endTime: z.string().trim().min(3).max(16),
  graceMinutes: z.number().int().min(0).max(240).default(0),
  geofenceLabel: z.string().trim().max(160).optional(),
  geofenceLatitude: z.number().min(-90).max(90).optional(),
  geofenceLongitude: z.number().min(-180).max(180).optional(),
  geofenceRadiusMeters: z.number().int().min(10).max(10000).optional()
}).superRefine((input, ctx) => {
  const hasPartialGeofence =
    input.geofenceLatitude !== undefined ||
    input.geofenceLongitude !== undefined ||
    input.geofenceRadiusMeters !== undefined;

  if (
    hasPartialGeofence &&
    (input.geofenceLatitude === undefined ||
      input.geofenceLongitude === undefined ||
      input.geofenceRadiusMeters === undefined)
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Geofence latitude, longitude, and radius are all required together."
    });
  }
});

export const createAttendanceRegularizationSchema = z.object({
  recordId: z.string().trim().min(1),
  requestedStatus: z.enum(["PRESENT", "ABSENT", "LATE", "HALF_DAY", "WFH"]),
  requestedCheckInAt: z.string().datetime().optional(),
  requestedCheckOutAt: z.string().datetime().optional(),
  reason: z.string().trim().min(2).max(500)
});

export const updateAttendanceRegularizationSchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "ESCALATED"]),
  decisionNote: z.string().trim().max(500).optional()
});

export const attendanceExportQuerySchema = z.object({
  format: z.enum(["json", "txt", "csv"]).default("json")
});

export type CreateAttendanceInput = z.infer<typeof createAttendanceSchema>;
export type UpdateAttendanceInput = z.infer<typeof updateAttendanceSchema>;
export type CreateAttendanceShiftInput = z.infer<typeof createAttendanceShiftSchema>;
export type CreateAttendanceRegularizationInput = z.infer<typeof createAttendanceRegularizationSchema>;
export type UpdateAttendanceRegularizationInput = z.infer<typeof updateAttendanceRegularizationSchema>;
export type AttendanceExportQueryInput = z.infer<typeof attendanceExportQuerySchema>;
