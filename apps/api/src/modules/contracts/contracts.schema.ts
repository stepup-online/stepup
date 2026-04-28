import { z } from "zod";

export const createContractSchema = z.object({
  title: z.string().min(1),
  status: z.enum(["DRAFT", "REVIEW", "APPROVED", "SENT", "SIGNED", "EXPIRED"]).optional(),
  partyName: z.string().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  contractValue: z.number().optional(),
  content: z.string().optional(),
});

export const updateContractSchema = createContractSchema.partial();
