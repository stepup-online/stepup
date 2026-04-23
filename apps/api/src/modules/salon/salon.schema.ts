import { z } from "zod";

export const createSalonServiceSchema = z.object({
  serviceCode: z.string().trim().min(2).max(80),
  name: z.string().trim().min(2).max(160),
  category: z.string().trim().max(80).optional(),
  durationMins: z.number().int().min(15).max(480).default(60),
  price: z.number().min(0).default(0)
});

export const createSalonClientSchema = z.object({
  clientCode: z.string().trim().min(2).max(80),
  fullName: z.string().trim().min(2).max(160),
  phone: z.string().trim().min(6).max(40).optional(),
  email: z.string().trim().email().optional(),
  membershipTier: z.string().trim().max(80).optional()
});

export const createSalonAppointmentSchema = z.object({
  bookingRef: z.string().trim().min(2).max(80),
  serviceId: z.string().trim().min(1),
  clientId: z.string().trim().min(1),
  stylistName: z.string().trim().max(160).optional(),
  scheduledAt: z.string().datetime(),
  notes: z.string().trim().max(1000).optional()
});

export const updateSalonAppointmentStatusSchema = z.object({
  status: z.enum(["BOOKED", "CONFIRMED", "IN_SERVICE", "COMPLETED", "NO_SHOW", "CANCELLED"]),
  notes: z.string().trim().max(1000).optional()
});

export type CreateSalonServiceInput = z.infer<typeof createSalonServiceSchema>;
export type CreateSalonClientInput = z.infer<typeof createSalonClientSchema>;
export type CreateSalonAppointmentInput = z.infer<typeof createSalonAppointmentSchema>;
export type UpdateSalonAppointmentStatusInput = z.infer<typeof updateSalonAppointmentStatusSchema>;
