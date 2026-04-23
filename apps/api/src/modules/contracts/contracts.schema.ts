import { z } from "zod";

export const createContractSchema = z.object({
  title: z.string().min(1).max(120),
  status: z.enum(["DRAFT", "REVIEW", "APPROVED", "SIGNED", "EXPIRED"]).default("DRAFT"),
  content: z.string().min(1),
  value: z.number().min(0).optional().nullable(),
  partyName: z.string().max(120).optional().nullable(),
  partyEmail: z.string().email().optional().nullable()
});

export const updateContractSchema = createContractSchema.partial();

export type CreateContractInput = z.infer<typeof createContractSchema>;
export type UpdateContractInput = z.infer<typeof updateContractSchema>;
