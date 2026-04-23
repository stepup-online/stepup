import { z } from "zod";

export const createWorkOrderSchema = z.object({
  customerName: z.string().trim().min(2).max(160),
  customerEmail: z.string().trim().email().optional(),
  customerPhone: z.string().trim().max(30).optional(),
  siteAddress: z.string().trim().min(10).max(300),
  issueSummary: z.string().trim().min(10).max(1000),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  assignedTo: z.string().trim().min(1).optional(),
  scheduledFor: z.string().datetime().optional(),
  linkedTicketId: z.string().trim().min(1).optional(),
  notes: z.string().trim().max(2000).optional()
});

export const updateWorkOrderSchema = z.object({
  status: z.enum(["OPEN", "DISPATCHED", "IN_PROGRESS", "DONE", "CANCELLED"]).optional(),
  assignedTo: z.string().trim().min(1).optional(),
  scheduledFor: z.string().datetime().optional(),
  notes: z.string().trim().max(2000).optional(),
  technicianSummary: z.string().trim().max(2000).optional(),
  partsUsed: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        quantity: z.number().min(0.1).max(10000),
        unit: z.string().trim().min(1).max(40).default("unit")
      })
    )
    .max(50)
    .optional()
});

export const sendWorkOrderUpdateSchema = z.object({
  body: z.string().trim().min(1).max(3000).optional()
});

export const createWorkOrderCheckpointSchema = z.object({
  checkpoint: z.enum(["EN_ROUTE", "ARRIVED", "WORK_STARTED", "WORK_PAUSED", "COMPLETED"]),
  note: z.string().trim().max(500).optional(),
  etaMinutes: z.number().int().min(0).max(1440).optional()
});

export const completeWorkOrderSchema = z.object({
  summary: z.string().trim().min(10).max(2000),
  resolutionCode: z.enum(["FIXED", "FOLLOW_UP_REQUIRED", "PARTS_REQUIRED", "NO_ACCESS", "CANCELLED"]).default("FIXED"),
  proofLinks: z.array(z.string().trim().url()).max(10).optional(),
  customerConfirmed: z.boolean().default(false),
  followUpRequired: z.boolean().default(false),
  followUpNotes: z.string().trim().max(1000).optional(),
  customerSignatureName: z.string().trim().min(2).max(160).optional()
});

export const submitPublicWorkOrderNoteSchema = z.object({
  customerName: z.string().trim().min(2).max(160).optional(),
  customerEmail: z.string().trim().email().optional(),
  body: z.string().trim().min(1).max(2000)
});

export const confirmPublicWorkOrderSchema = z.object({
  customerName: z.string().trim().min(2).max(160).optional(),
  customerEmail: z.string().trim().email().optional(),
  satisfied: z.boolean(),
  note: z.string().trim().max(1000).optional()
});

export const exportFieldServiceQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json")
});

export type CreateWorkOrderInput = z.infer<typeof createWorkOrderSchema>;
export type UpdateWorkOrderInput = z.infer<typeof updateWorkOrderSchema>;
export type SendWorkOrderUpdateInput = z.infer<typeof sendWorkOrderUpdateSchema>;
export type CreateWorkOrderCheckpointInput = z.infer<typeof createWorkOrderCheckpointSchema>;
export type CompleteWorkOrderInput = z.infer<typeof completeWorkOrderSchema>;
export type SubmitPublicWorkOrderNoteInput = z.infer<typeof submitPublicWorkOrderNoteSchema>;
export type ConfirmPublicWorkOrderInput = z.infer<typeof confirmPublicWorkOrderSchema>;
export type ExportFieldServiceQueryInput = z.infer<typeof exportFieldServiceQuerySchema>;
