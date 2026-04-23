import path from "node:path";
import { prisma } from "../../lib/prisma";
import {
  abortMultipartUpload,
  completeMultipartUpload,
  getMultipartPresignedPartUrls,
  getSignedDownloadUrl,
  getSignedUploadUrl,
  getStorageProvider,
  getStorageStatus,
  initiateMultipartUpload,
  resolveAssetUrl,
  storeLocalPlaceholder,
  storeStorageObject
} from "../../lib/storage";
import type { RequestSession } from "../../types/fastify";
import type {
  MultipartAbortInput,
  MultipartCompleteInput,
  MultipartInitInput,
  MultipartUrlsInput,
  SignedDownloadInput,
  SignedUploadInput
} from "./storage.schema";

const db = prisma as any;

function sanitizeSegment(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9.-]+/g, "-").replace(/^-+|-+$/g, "");
}

function buildStorageKey(session: RequestSession, folder: string, name: string) {
  const extension = path.extname(name) || ".bin";
  const baseName = sanitizeSegment(path.basename(name, extension)) || "asset";
  return `${sanitizeSegment(folder)}/${session.tenant.slug}/${Date.now()}-${baseName}${extension}`;
}

export const storageService = {
  async getProvider(session: RequestSession) {
    return getStorageProvider(session.tenant.id);
  },

  async getStatus(session: RequestSession) {
    return getStorageStatus(session.tenant.id);
  },

  async createSignedUpload(session: RequestSession, input: SignedUploadInput) {
    const signed = await getSignedUploadUrl(session.tenant.id, input.storageKey, input.expiresInSeconds);
    return {
      ...signed,
      tenantId: session.tenant.id
    };
  },

  async createSignedDownload(session: RequestSession, input: SignedDownloadInput) {
    const signed = await getSignedDownloadUrl(session.tenant.id, input.storageKey, input.expiresInSeconds);
    return {
      ...signed,
      tenantId: session.tenant.id
    };
  },

  async initiateMultipart(session: RequestSession, input: MultipartInitInput) {
    const storageKey = buildStorageKey(session, input.folder, input.name);
    const result = await initiateMultipartUpload(session.tenant.id, storageKey, input.metadata);
    const publicUrl = await resolveAssetUrl(storageKey, session.tenant.id);

    const created = await db.fileAsset.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        storageKey,
        bucket: (await getStorageStatus(session.tenant.id)).bucket,
        provider: result.provider,
        contentType: input.contentType,
        sizeBytes: 0,
        status: "PENDING_UPLOAD",
        publicUrl,
        metadataJson: {
          folder: input.folder,
          uploadMode: "multipart",
          uploadId: result.uploadId
        },
        createdBy: session.user.id
      }
    });

    return {
      asset: created,
      multipart: result
    };
  },

  async getMultipartPartUrls(session: RequestSession, input: MultipartUrlsInput) {
    const asset = await db.fileAsset.findFirst({
      where: {
        tenantId: session.tenant.id,
        storageKey: input.storageKey,
        status: "PENDING_UPLOAD"
      }
    });

    if (!asset) {
      throw new Error("Multipart upload not found or already completed.");
    }

    const result = await getMultipartPresignedPartUrls(
      session.tenant.id,
      input.storageKey,
      input.uploadId,
      input.partCount,
      input.expiresInSeconds
    );

    return result;
  },

  async completeMultipart(session: RequestSession, input: MultipartCompleteInput) {
    const asset = await db.fileAsset.findFirst({
      where: {
        tenantId: session.tenant.id,
        storageKey: input.storageKey,
        status: "PENDING_UPLOAD"
      }
    });

    if (!asset) {
      throw new Error("Multipart upload not found or already completed.");
    }

    const result = await completeMultipartUpload(
      session.tenant.id,
      input.storageKey,
      input.uploadId,
      input.parts
    );

    const updated = await db.fileAsset.update({
      where: { id: asset.id },
      data: {
        status: "READY",
        provider: result.provider,
        publicUrl: result.publicUrl,
        metadataJson: {
          ...(typeof asset.metadataJson === "object" && asset.metadataJson !== null ? asset.metadataJson : {}),
          uploadMode: "multipart",
          uploadId: input.uploadId,
          completedAt: new Date().toISOString()
        }
      }
    });

    return { asset: updated, result };
  },

  async abortMultipart(session: RequestSession, input: MultipartAbortInput) {
    const asset = await db.fileAsset.findFirst({
      where: {
        tenantId: session.tenant.id,
        storageKey: input.storageKey,
        status: "PENDING_UPLOAD"
      }
    });

    if (!asset) {
      throw new Error("Multipart upload not found or already completed.");
    }

    await abortMultipartUpload(session.tenant.id, input.storageKey, input.uploadId);

    await db.fileAsset.update({
      where: { id: asset.id },
      data: {
        status: "ABORTED",
        metadataJson: {
          ...(typeof asset.metadataJson === "object" && asset.metadataJson !== null ? asset.metadataJson : {}),
          uploadMode: "multipart",
          uploadId: input.uploadId,
          abortedAt: new Date().toISOString()
        }
      }
    });

    return { success: true };
  }
};
