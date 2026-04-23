import { z } from "zod";

export const createLeavePolicySchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(80),
  annualDays: z.number().int().min(0).max(365),
  carryForward: z.boolean().default(false)
});

export const createLeaveHolidaySchema = z.object({
  name: z.string().trim().min(2).max(120),
  holidayDate: z.string().datetime(),
  location: z.string().trim().max(120).optional()
});

export const createLeaveRequestSchema = z.object({
  employeeId: z.string().trim().min(1),
  employeeName: z.string().trim().min(2).max(160),
  policyId: z.string().trim().min(1).optional(),
  fromDate: z.string().datetime(),
  toDate: z.string().datetime(),
  reason: z.string().trim().max(1000).optional()
});

export const updateLeaveRequestSchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "CANCELLED"]),
  decisionNote: z.string().trim().max(500).optional()
});

export const leaveExportQuerySchema = z.object({
  format: z.enum(["json", "txt"]).default("json")
});

export type CreateLeavePolicyInput = z.infer<typeof createLeavePolicySchema>;
export type CreateLeaveHolidayInput = z.infer<typeof createLeaveHolidaySchema>;
export type CreateLeaveRequestInput = z.infer<typeof createLeaveRequestSchema>;
export type UpdateLeaveRequestInput = z.infer<typeof updateLeaveRequestSchema>;
export type LeaveExportQueryInput = z.infer<typeof leaveExportQuerySchema>;
