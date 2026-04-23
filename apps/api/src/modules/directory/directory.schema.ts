import { z } from "zod";

export const directoryQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  department: z.string().trim().min(1).max(120).optional(),
  role: z.string().trim().min(1).max(40).optional()
});

export const exportDirectoryQuerySchema = directoryQuerySchema.extend({
  format: z.enum(["json", "csv"]).default("csv")
});

export type DirectoryQueryInput = z.infer<typeof directoryQuerySchema>;
export type ExportDirectoryQueryInput = z.infer<typeof exportDirectoryQuerySchema>;
