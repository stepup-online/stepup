import { z } from "zod";

export const createRealEstateListingSchema = z.object({
  listingCode: z.string().trim().min(2).max(80),
  title: z.string().trim().min(2).max(160),
  propertyType: z.string().trim().min(2).max(80),
  locality: z.string().trim().min(2).max(120),
  askingPrice: z.number().min(0).default(0),
  bedrooms: z.number().int().min(0).max(20).default(0),
  ownerName: z.string().trim().max(160).optional(),
  ownerPhone: z.string().trim().min(6).max(40).optional()
});

export const createRealEstateLeadSchema = z.object({
  listingId: z.string().trim().min(1).optional(),
  fullName: z.string().trim().min(2).max(160),
  phone: z.string().trim().min(6).max(40).optional(),
  email: z.string().trim().email().optional(),
  budget: z.number().min(0).default(0),
  source: z.string().trim().min(2).max(80).default("DIRECT"),
  notes: z.string().trim().max(1000).optional()
});

export const createRealEstateVisitSchema = z.object({
  visitRef: z.string().trim().min(2).max(80),
  listingId: z.string().trim().min(1),
  leadId: z.string().trim().min(1),
  scheduledAt: z.string().datetime(),
  notes: z.string().trim().max(1000).optional()
});

export const updateRealEstateVisitStatusSchema = z.object({
  status: z.enum(["SCHEDULED", "CONFIRMED", "COMPLETED", "NO_SHOW", "CANCELLED"]),
  notes: z.string().trim().max(1000).optional()
});

export type CreateRealEstateListingInput = z.infer<typeof createRealEstateListingSchema>;
export type CreateRealEstateLeadInput = z.infer<typeof createRealEstateLeadSchema>;
export type CreateRealEstateVisitInput = z.infer<typeof createRealEstateVisitSchema>;
export type UpdateRealEstateVisitStatusInput = z.infer<typeof updateRealEstateVisitStatusSchema>;
