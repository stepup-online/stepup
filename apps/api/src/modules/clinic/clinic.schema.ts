import { z } from "zod";

export const createClinicDoctorSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  specialty: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(40).optional(),
  email: z.string().trim().email().optional(),
  consultationFee: z.number().min(0).default(0)
});

export const createClinicPatientSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  patientCode: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(6).max(40).optional(),
  email: z.string().trim().email().optional(),
  dateOfBirth: z.string().datetime().optional(),
  gender: z.string().trim().min(1).max(32).optional(),
  bloodGroup: z.string().trim().min(1).max(16).optional(),
  notes: z.string().trim().max(1000).optional()
});

export const createClinicAppointmentSchema = z.object({
  doctorId: z.string().trim().min(1),
  patientId: z.string().trim().min(1),
  appointmentNo: z.string().trim().min(2).max(80),
  scheduledAt: z.string().datetime(),
  reason: z.string().trim().max(200).optional(),
  notes: z.string().trim().max(1000).optional()
});

export const updateClinicAppointmentStatusSchema = z.object({
  status: z.enum(["SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "NO_SHOW"]),
  notes: z.string().trim().max(1000).optional()
});

export const updateClinicDoctorSchema = z.object({
  fullName: z.string().trim().min(2).max(160).optional(),
  specialty: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().min(6).max(40).optional(),
  email: z.string().trim().email().optional(),
  consultationFee: z.number().min(0).optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional()
});

export const updateClinicPatientSchema = z.object({
  fullName: z.string().trim().min(2).max(160).optional(),
  phone: z.string().trim().min(6).max(40).optional(),
  email: z.string().trim().email().optional(),
  dateOfBirth: z.string().datetime().optional().nullable(),
  gender: z.string().trim().min(1).max(32).optional(),
  bloodGroup: z.string().trim().min(1).max(16).optional(),
  notes: z.string().trim().max(1000).optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional()
});

export const updateClinicAppointmentSchema = z.object({
  doctorId: z.string().trim().min(1).optional(),
  patientId: z.string().trim().min(1).optional(),
  scheduledAt: z.string().datetime().optional(),
  reason: z.string().trim().max(200).optional(),
  notes: z.string().trim().max(1000).optional()
});

export const exportClinicSuiteQuerySchema = z.object({
  format: z.enum(["json", "txt"]).default("json")
});

export const createClinicInvoiceSchema = z.object({
  customerName: z.string().trim().min(2).max(160),
  customerEmail: z.string().trim().email().optional(),
  totalAmount: z.number().min(0).default(0),
  notes: z.string().trim().max(1000).optional(),
  items: z.array(z.object({
    description: z.string().trim().min(2).max(200),
    quantity: z.number().positive().default(1),
    unitPrice: z.number().min(0).default(0)
  })).min(1).max(50)
});

export const createClinicInventorySchema = z.object({
  sku: z.string().trim().min(2).max(64),
  name: z.string().trim().min(2).max(160),
  category: z.string().trim().min(2).max(80).default("CLINIC_MEDICINE"),
  unit: z.string().trim().min(1).max(20).default("PCS"),
  warehouse: z.string().trim().min(2).max(120).default("Clinic Warehouse"),
  location: z.string().trim().min(2).max(80).default("A-01"),
  reorderLevel: z.number().min(0).default(0),
  unitCost: z.number().min(0).default(0),
  salePrice: z.number().min(0).default(0)
});

export type CreateClinicDoctorInput = z.infer<typeof createClinicDoctorSchema>;
export type CreateClinicPatientInput = z.infer<typeof createClinicPatientSchema>;
export type CreateClinicAppointmentInput = z.infer<typeof createClinicAppointmentSchema>;
export type UpdateClinicAppointmentStatusInput = z.infer<typeof updateClinicAppointmentStatusSchema>;
export type UpdateClinicDoctorInput = z.infer<typeof updateClinicDoctorSchema>;
export type UpdateClinicPatientInput = z.infer<typeof updateClinicPatientSchema>;
export type UpdateClinicAppointmentInput = z.infer<typeof updateClinicAppointmentSchema>;
export type ExportClinicSuiteQuery = z.infer<typeof exportClinicSuiteQuerySchema>;
export type CreateClinicInvoiceInput = z.infer<typeof createClinicInvoiceSchema>;
export type CreateClinicInventoryInput = z.infer<typeof createClinicInventorySchema>;
