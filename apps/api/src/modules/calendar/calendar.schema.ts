import { z } from "zod";

export const createCalendarEventSchema = z.object({
  calendarName: z.string().trim().min(2).max(80).default("Work"),
  title: z.string().trim().min(2).max(140),
  description: z.string().trim().min(1).max(1200).optional(),
  startAt: z.string().datetime(),
  endAt: z.string().datetime(),
  location: z.string().trim().min(1).max(200).optional(),
  color: z.string().trim().min(4).max(20).optional(),
  isAllDay: z.boolean().default(false),
  recurrenceRule: z.string().trim().min(2).max(200).optional(),
  attendees: z.array(z.string().trim().email()).max(64).optional(),
  reminderMinutes: z.array(z.number().int().min(0).max(10080)).max(10).optional(),
  resourceRefs: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  meetRoomId: z.string().trim().min(1).max(120).optional(),
  createMeetRoom: z.boolean().default(false),
  allowConflicts: z.boolean().default(false)
});

export const updateCalendarEventSchema = z.object({
  calendarName: z.string().trim().min(2).max(80).optional(),
  title: z.string().trim().min(2).max(140).optional(),
  description: z.string().trim().min(1).max(1200).nullable().optional(),
  startAt: z.string().datetime().nullable().optional(),
  endAt: z.string().datetime().nullable().optional(),
  location: z.string().trim().min(1).max(200).nullable().optional(),
  color: z.string().trim().min(4).max(20).optional(),
  isAllDay: z.boolean().optional(),
  recurrenceRule: z.string().trim().min(2).max(200).nullable().optional(),
  attendees: z.array(z.string().trim().email()).max(64).optional(),
  reminderMinutes: z.array(z.number().int().min(0).max(10080)).max(10).optional(),
  resourceRefs: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  status: z.enum(["CONFIRMED", "TENTATIVE", "CANCELLED"]).optional(),
  meetRoomId: z.string().trim().min(1).max(120).nullable().optional(),
  createMeetRoom: z.boolean().optional(),
  allowConflicts: z.boolean().optional()
});

export const calendarConflictCheckSchema = z.object({
  title: z.string().trim().min(2).max(140).optional(),
  calendarName: z.string().trim().min(2).max(80).optional(),
  startAt: z.string().datetime(),
  endAt: z.string().datetime(),
  attendees: z.array(z.string().trim().email()).max(64).optional(),
  resourceRefs: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  eventId: z.string().trim().min(1).optional()
});

export const calendarBookingPlanSchema = z.object({
  calendarName: z.string().trim().min(2).max(80).optional(),
  dateFrom: z.string().datetime(),
  dateTo: z.string().datetime(),
  durationMinutes: z.number().int().min(15).max(480),
  attendees: z.array(z.string().trim().email()).max(64).optional(),
  resourceRefs: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  requireMeetRoom: z.boolean().default(false),
  requireLocation: z.boolean().default(false)
});

export const exportCalendarQuerySchema = z.object({
  format: z.enum(["json", "ics"]).default("json"),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  calendarName: z.string().trim().min(2).max(80).optional()
});

export const calendarAttendeeResponseSchema = z.object({
  email: z.string().trim().email(),
  status: z.enum(["PENDING", "ACCEPTED", "TENTATIVE", "DECLINED"])
});

export const calendarReminderSweepSchema = z.object({
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional()
});

export type CreateCalendarEventInput = z.infer<typeof createCalendarEventSchema>;
export type UpdateCalendarEventInput = z.infer<typeof updateCalendarEventSchema>;
export type ExportCalendarQueryInput = z.infer<typeof exportCalendarQuerySchema>;
export type CalendarConflictCheckInput = z.infer<typeof calendarConflictCheckSchema>;
export type CalendarBookingPlanInput = z.infer<typeof calendarBookingPlanSchema>;
export type CalendarAttendeeResponseInput = z.infer<typeof calendarAttendeeResponseSchema>;
export type CalendarReminderSweepInput = z.infer<typeof calendarReminderSweepSchema>;
