import { z } from "zod";

export const createSchoolClassSchema = z.object({
  name: z.string().trim().min(2).max(120),
  section: z.string().trim().min(1).max(20).optional(),
  academicYear: z.string().trim().min(4).max(20).default("2026-2027"),
  classTeacher: z.string().trim().min(2).max(120).optional()
});

export const createSchoolStudentSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  admissionNo: z.string().trim().min(2).max(80),
  parentName: z.string().trim().min(2).max(120).optional(),
  parentPhone: z.string().trim().min(6).max(40).optional(),
  classId: z.string().trim().min(1).optional(),
  feeBalance: z.number().min(0).default(0)
});

export const createSchoolAttendanceSchema = z.object({
  studentId: z.string().trim().min(1),
  attendanceDate: z.string().datetime().optional(),
  status: z.enum(["PRESENT", "ABSENT", "LATE"]).default("PRESENT"),
  notes: z.string().trim().max(500).optional()
});

export const updateSchoolClassSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  section: z.string().trim().min(1).max(20).optional(),
  academicYear: z.string().trim().min(4).max(20).optional(),
  classTeacher: z.string().trim().min(2).max(120).optional()
});

export const updateSchoolStudentSchema = z.object({
  fullName: z.string().trim().min(2).max(160).optional(),
  admissionNo: z.string().trim().min(2).max(80).optional(),
  parentName: z.string().trim().min(2).max(120).optional(),
  parentPhone: z.string().trim().min(6).max(40).optional(),
  classId: z.string().trim().min(1).optional().nullable(),
  feeBalance: z.number().min(0).optional()
});

export const exportSchoolSuiteQuerySchema = z.object({
  format: z.enum(["json", "txt"]).default("json")
});

export const createSchoolInvoiceSchema = z.object({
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

export const createSchoolInventorySchema = z.object({
  sku: z.string().trim().min(2).max(64),
  name: z.string().trim().min(2).max(160),
  category: z.string().trim().min(2).max(80).default("SCHOOL_SUPPLY"),
  unit: z.string().trim().min(1).max(20).default("PCS"),
  warehouse: z.string().trim().min(2).max(120).default("School Warehouse"),
  location: z.string().trim().min(2).max(80).default("A-01"),
  reorderLevel: z.number().min(0).default(0),
  unitCost: z.number().min(0).default(0),
  salePrice: z.number().min(0).default(0)
});

export const createSchoolScheduleSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(1000).optional(),
  startAt: z.string().datetime(),
  endAt: z.string().datetime(),
  location: z.string().trim().max(120).optional(),
  classIds: z.array(z.string().trim().min(1)).optional()
});

export type CreateSchoolClassInput = z.infer<typeof createSchoolClassSchema>;
export type CreateSchoolStudentInput = z.infer<typeof createSchoolStudentSchema>;
export type CreateSchoolAttendanceInput = z.infer<typeof createSchoolAttendanceSchema>;
export type UpdateSchoolClassInput = z.infer<typeof updateSchoolClassSchema>;
export type UpdateSchoolStudentInput = z.infer<typeof updateSchoolStudentSchema>;
export type ExportSchoolSuiteQuery = z.infer<typeof exportSchoolSuiteQuerySchema>;
export type CreateSchoolInvoiceInput = z.infer<typeof createSchoolInvoiceSchema>;
export type CreateSchoolInventoryInput = z.infer<typeof createSchoolInventorySchema>;
export type CreateSchoolScheduleInput = z.infer<typeof createSchoolScheduleSchema>;
