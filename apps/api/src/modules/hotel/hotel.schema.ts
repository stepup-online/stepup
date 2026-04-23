import { z } from "zod";

export const createHotelRoomSchema = z.object({
  roomNumber: z.string().trim().min(1).max(40),
  roomType: z.string().trim().min(2).max(80),
  floor: z.string().trim().max(40).optional(),
  baseRate: z.number().min(0).default(0),
  capacity: z.number().int().min(1).max(20).default(2)
});

export const createHotelReservationSchema = z.object({
  bookingRef: z.string().trim().min(2).max(80),
  guestName: z.string().trim().min(2).max(160),
  guestPhone: z.string().trim().min(6).max(40).optional(),
  guestEmail: z.string().trim().email().optional(),
  roomId: z.string().trim().min(1),
  checkInDate: z.string().datetime(),
  checkOutDate: z.string().datetime(),
  adults: z.number().int().min(1).max(10).default(1),
  children: z.number().int().min(0).max(10).default(0),
  totalAmount: z.number().min(0).default(0),
  source: z.string().trim().min(2).max(40).default("DIRECT"),
  notes: z.string().trim().max(1000).optional()
});

export const updateHotelReservationStatusSchema = z.object({
  status: z.enum(["RESERVED", "CHECKED_IN", "CHECKED_OUT", "CANCELLED"]),
  notes: z.string().trim().max(1000).optional()
});

export const updateHotelRoomSchema = z.object({
  roomNumber: z.string().trim().min(1).max(40).optional(),
  roomType: z.string().trim().min(2).max(80).optional(),
  floor: z.string().trim().max(40).optional(),
  baseRate: z.number().min(0).optional(),
  capacity: z.number().int().min(1).max(20).optional(),
  status: z.enum(["AVAILABLE", "OCCUPIED", "MAINTENANCE"]).optional()
});

export const updateHotelReservationSchema = z.object({
  bookingRef: z.string().trim().min(2).max(80).optional(),
  guestName: z.string().trim().min(2).max(160).optional(),
  guestPhone: z.string().trim().min(6).max(40).optional(),
  guestEmail: z.string().trim().email().optional(),
  roomId: z.string().trim().min(1).optional(),
  checkInDate: z.string().datetime().optional(),
  checkOutDate: z.string().datetime().optional(),
  adults: z.number().int().min(1).max(10).optional(),
  children: z.number().int().min(0).max(10).optional(),
  totalAmount: z.number().min(0).optional(),
  source: z.string().trim().min(2).max(40).optional(),
  notes: z.string().trim().max(1000).optional()
});

export const exportHotelSuiteQuerySchema = z.object({
  format: z.enum(["json", "txt"]).default("json")
});

export type CreateHotelRoomInput = z.infer<typeof createHotelRoomSchema>;
export type CreateHotelReservationInput = z.infer<typeof createHotelReservationSchema>;
export type UpdateHotelReservationStatusInput = z.infer<typeof updateHotelReservationStatusSchema>;
export type UpdateHotelRoomInput = z.infer<typeof updateHotelRoomSchema>;
export type UpdateHotelReservationInput = z.infer<typeof updateHotelReservationSchema>;
export type ExportHotelSuiteQuery = z.infer<typeof exportHotelSuiteQuerySchema>;
