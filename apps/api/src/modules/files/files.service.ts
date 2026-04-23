import path from "node:path";
import { prisma } from "../../lib/prisma";
import {
  getSignedDownloadUrl,
  getSignedUploadUrl,
  getStorageProvider,
  getStorageStatus,
  resolveAssetUrl,
  storeLocalPlaceholder,
  storeStorageObject
} from "../../lib/storage";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateFileAssetInput,
  CreateSignedUploadInput,
  UploadFileAssetInput
} from "./files.schema";

const db = prisma as any;

function sanitizeSegment(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9.-]+/g, "-").replace(/^-+|-+$/g, "");
}

function buildStorageKey(session: RequestSession, folder: string, name: string) {
  const extension = path.extname(name) || ".bin";
  const baseName = sanitizeSegment(path.basename(name, extension)) || "asset";
  return `${sanitizeSegment(folder)}/${session.tenant.slug}/${Date.now()}-${baseName}${extension}`;
}

export const filesService = {
  async listAssets(session: RequestSession) {
    return db.fileAsset.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: { createdAt: "desc" },
      take: 50
    });
  },

  async createAsset(session: RequestSession, input: CreateFileAssetInput) {
    const storageKey = buildStorageKey(session, input.folder, input.name);
    const provider = await getStorageProvider(session.tenant.id);
    const publicUrl = await resolveAssetUrl(storageKey, session.tenant.id);

    if (provider === "LOCAL") {
      await storeLocalPlaceholder(
        storageKey,
        input.placeholderContent ??
          `StepUp local placeholder asset for ${input.name}\nGenerated at ${new Date().toISOString()}`
      );
    }

    const created = await db.fileAsset.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        storageKey,
        bucket: (await getStorageStatus(session.tenant.id)).bucket,
        provider,
        contentType: input.contentType,
        sizeBytes: input.sizeBytes,
        status: "READY",
        entityType: input.entityType,
        entityId: input.entityId,
        publicUrl,
        metadataJson: {
          folder: input.folder,
          placeholder: provider === "LOCAL"
        },
        createdBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "files.asset.create",
        entityType: "file_asset",
        entityId: created.id,
        payload: JSON.stringify({
          name: created.name,
          storageKey: created.storageKey,
          provider: created.provider
        })
      }
    });

    return created;
  },

  async uploadAsset(session: RequestSession, input: UploadFileAssetInput) {
    const storageKey = buildStorageKey(session, input.folder, input.name);
    const buffer = Buffer.from(input.contentBase64, "base64");
    const stored = await storeStorageObject({
      tenantId: session.tenant.id,
      storageKey,
      body: buffer,
      contentType: input.contentType
    });

    const created = await db.fileAsset.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        storageKey,
        bucket: stored.bucket,
        provider: stored.provider,
        contentType: input.contentType,
        sizeBytes: buffer.byteLength,
        status: "READY",
        entityType: input.entityType,
        entityId: input.entityId,
        publicUrl: stored.publicUrl,
        metadataJson: {
          folder: input.folder,
          uploadMode: "direct-base64"
        },
        createdBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "files.asset.upload",
        entityType: "file_asset",
        entityId: created.id,
        payload: JSON.stringify({
          name: created.name,
          storageKey: created.storageKey,
          provider: created.provider,
          sizeBytes: created.sizeBytes
        })
      }
    });

    return created;
  },

  async createSignedUpload(session: RequestSession, input: CreateSignedUploadInput) {
    const storageKey = buildStorageKey(session, input.folder, input.name);
    const signed = await getSignedUploadUrl(session.tenant.id, storageKey, input.expiresInSeconds);
    const publicUrl = await resolveAssetUrl(storageKey, session.tenant.id);
    const status = signed.provider === "MINIO" ? "PENDING_UPLOAD" : "READY";

    if (signed.provider === "LOCAL") {
      await storeLocalPlaceholder(
        storageKey,
        input.placeholderContent ??
          `StepUp local asset reserved for ${input.name}\nGenerated at ${new Date().toISOString()}`
      );
    }

    const created = await db.fileAsset.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        storageKey,
        bucket: (await getStorageStatus(session.tenant.id)).bucket,
        provider: signed.provider,
        contentType: input.contentType,
        sizeBytes: input.sizeBytes,
        status,
        entityType: input.entityType,
        entityId: input.entityId,
        publicUrl,
        metadataJson: {
          folder: input.folder,
          uploadMode: signed.provider === "MINIO" ? "signed-url" : "local-placeholder",
          expiresInSeconds: input.expiresInSeconds
        },
        createdBy: session.user.id
      }
    });

    return {
      asset: created,
      upload: signed
    };
  },

  async getDownloadLink(session: RequestSession, assetId: string) {
    const asset = await db.fileAsset.findFirst({
      where: {
        id: assetId,
        tenantId: session.tenant.id
      }
    });

    if (!asset) {
      throw new Error("File asset not found.");
    }

    return {
      ...(await getSignedDownloadUrl(session.tenant.id, asset.storageKey)),
      assetId: asset.id,
      name: asset.name,
      fileProvider: asset.provider
    };
  },

  async getStorageStatus(session: RequestSession) {
    return getStorageStatus(session.tenant.id);
  }
};
