import { z } from "zod";

export const createFileAssetSchema = z.object({
  name: z.string().trim().min(1).max(160),
  contentType: z.string().trim().min(1).max(120),
  sizeBytes: z.number().int().nonnegative().default(0),
  entityType: z.string().trim().min(1).max(80).optional(),
  entityId: z.string().trim().min(1).max(120).optional(),
  folder: z.string().trim().min(1).max(120).default("general"),
  placeholderContent: z.string().trim().max(2000).optional()
});

export const uploadFileAssetSchema = createFileAssetSchema.extend({
  contentBase64: z.string().trim().min(1)
});

export const createSignedUploadSchema = createFileAssetSchema.extend({
  expiresInSeconds: z.number().int().min(60).max(86400).default(900)
});

export type CreateFileAssetInput = z.infer<typeof createFileAssetSchema>;
export type UploadFileAssetInput = z.infer<typeof uploadFileAssetSchema>;
export type CreateSignedUploadInput = z.infer<typeof createSignedUploadSchema>;
