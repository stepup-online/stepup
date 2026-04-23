import { z } from "zod";

export const signedUploadSchema = z.object({
  storageKey: z.string().trim().min(1).max(500),
  expiresInSeconds: z.number().int().min(60).max(86400).default(900)
});

export const signedDownloadSchema = z.object({
  storageKey: z.string().trim().min(1).max(500),
  expiresInSeconds: z.number().int().min(60).max(86400).default(900)
});

export const multipartInitSchema = z.object({
  name: z.string().trim().min(1).max(260),
  folder: z.string().trim().min(1).max(120).default("general"),
  contentType: z.string().trim().min(1).max(120),
  metadata: z.record(z.string().trim().min(1)).optional()
});

export const multipartUrlsSchema = z.object({
  storageKey: z.string().trim().min(1).max(500),
  uploadId: z.string().trim().min(1).max(500),
  partCount: z.number().int().min(1).max(100).default(1),
  expiresInSeconds: z.number().int().min(60).max(86400).default(900)
});

export const multipartCompleteSchema = z.object({
  storageKey: z.string().trim().min(1).max(500),
  uploadId: z.string().trim().min(1).max(500),
  parts: z
    .array(
      z.object({
        part: z.number().int().min(1),
        etag: z.string().trim().optional()
      })
    )
    .min(1)
});

export const multipartAbortSchema = z.object({
  storageKey: z.string().trim().min(1).max(500),
  uploadId: z.string().trim().min(1).max(500)
});

export type SignedUploadInput = z.infer<typeof signedUploadSchema>;
export type SignedDownloadInput = z.infer<typeof signedDownloadSchema>;
export type MultipartInitInput = z.infer<typeof multipartInitSchema>;
export type MultipartUrlsInput = z.infer<typeof multipartUrlsSchema>;
export type MultipartCompleteInput = z.infer<typeof multipartCompleteSchema>;
export type MultipartAbortInput = z.infer<typeof multipartAbortSchema>;
