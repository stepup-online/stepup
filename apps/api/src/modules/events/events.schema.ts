import { z } from "zod";

const eventStatusSchema = z.enum(["DRAFT", "PUBLISHED", "LIVE", "COMPLETED", "CANCELLED"]);
const registrationStatusSchema = z.enum(["REGISTERED", "CONFIRMED", "WAITLISTED", "CANCELLED", "ATTENDED"]);

export const listEventsQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: eventStatusSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12)
});

export const createEventRegistrationSchema = z.object({
  attendeeName: z.string().trim().min(2).max(160),
  attendeeEmail: z.string().trim().email(),
  attendeePhone: z.string().trim().max(40).optional(),
  ticketType: z.string().trim().min(2).max(80).default("GENERAL"),
  status: registrationStatusSchema.default("REGISTERED"),
  notes: z.string().trim().max(500).optional()
});

export const createEventTicketTypeSchema = z.object({
  name: z.string().trim().min(2).max(80),
  priceInr: z.number().min(0).max(10000000).default(0),
  capacity: z.number().int().min(1).max(100000).optional()
});

export const createEventReminderSchema = z.object({
  channel: z.enum(["EMAIL", "SMS", "WHATSAPP", "PUSH"]).default("EMAIL"),
  message: z.string().trim().min(5).max(1000),
  sendAt: z.string().datetime().optional()
});

export const createEventSchema = z.object({
  name: z.string().trim().min(3).max(160),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/),
  description: z.string().trim().max(1000).optional(),
  location: z.string().trim().min(2).max(240),
  startAt: z.string().datetime(),
  endAt: z.string().datetime(),
  capacity: z.number().int().min(1).max(100000).default(100),
  registrationMode: z.string().trim().min(2).max(40).default("OPEN"),
  status: eventStatusSchema.default("DRAFT")
});

export const updateEventSchema = createEventSchema.partial();

export const updateEventRegistrationSchema = z.object({
  status: registrationStatusSchema,
  notes: z.string().trim().max(500).optional()
});

export const exportEventsQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export const eventsOpsQueueQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(12)
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type CreateEventRegistrationInput = z.infer<typeof createEventRegistrationSchema>;
export type UpdateEventRegistrationInput = z.infer<typeof updateEventRegistrationSchema>;
export type ListEventsQueryInput = z.infer<typeof listEventsQuerySchema>;
export type CreateEventTicketTypeInput = z.infer<typeof createEventTicketTypeSchema>;
export type CreateEventReminderInput = z.infer<typeof createEventReminderSchema>;
export type ExportEventsQueryInput = z.infer<typeof exportEventsQuerySchema>;
export type EventsOpsQueueQueryInput = z.infer<typeof eventsOpsQueueQuerySchema>;
