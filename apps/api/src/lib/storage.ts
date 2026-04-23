import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { Client as MinioClient } from "minio";
import { env } from "../config/env";
import { prisma } from "./prisma";

type StorageTarget = {
  provider: "LOCAL" | "MINIO";
  bucket: string;
  region: string;
  endpoint: string;
  accessKey: string;
  secretKey: string;
  publicBaseUrl: string;
};

type StorageUploadInput = {
  tenantId?: string;
  storageKey: string;
  body: Buffer;
  contentType: string;
};

const minioClientCache = new Map<string, MinioClient>();

function getApiOrigin() {
  return env.API_ORIGIN.trim().replace(/\/$/, "");
}

function getLocalStorageRoot() {
  return path.resolve(process.cwd(), env.FILE_STORAGE_LOCAL_ROOT);
}

export function getLocalStoragePath(storageKey: string) {
  return path.resolve(getLocalStorageRoot(), storageKey.replaceAll("/", path.sep));
}

export function isMinioEnabled(target?: Pick<StorageTarget, "endpoint" | "accessKey" | "secretKey">) {
  const source = target ?? {
    endpoint: env.FILE_STORAGE_ENDPOINT,
    accessKey: env.FILE_STORAGE_ACCESS_KEY,
    secretKey: env.FILE_STORAGE_SECRET_KEY
  };

  return Boolean(source.endpoint.trim() && source.accessKey.trim() && source.secretKey.trim());
}

async function getTenantStorageTarget(tenantId?: string): Promise<StorageTarget> {
  const integration =
    tenantId
      ? await (prisma as any).tenantIntegration.findFirst({
          where: {
            tenantId,
            provider: "MINIO",
            integrationType: "STORAGE",
            status: "ACTIVE"
          },
          orderBy: { updatedAt: "desc" }
        })
      : null;

  const config = (integration?.settingsJson as Record<string, unknown> | null) ?? {};
  const credentials = (integration?.credentialsJson as Record<string, unknown> | null) ?? {};
  const provider = String(integration?.provider ?? (isMinioEnabled() ? "MINIO" : "LOCAL")).toUpperCase();

  return {
    provider: provider === "MINIO" ? "MINIO" : "LOCAL",
    bucket: String(config.bucket ?? env.FILE_STORAGE_BUCKET),
    region: String(config.region ?? env.FILE_STORAGE_REGION),
    endpoint: String(config.endpoint ?? credentials.endpoint ?? env.FILE_STORAGE_ENDPOINT),
    accessKey: String(credentials.accessKey ?? credentials.accessKeyId ?? env.FILE_STORAGE_ACCESS_KEY),
    secretKey: String(credentials.secretKey ?? credentials.secretAccessKey ?? env.FILE_STORAGE_SECRET_KEY),
    publicBaseUrl: String(config.publicBaseUrl ?? env.FILE_STORAGE_PUBLIC_BASE_URL)
  };
}

function getMinioClient(target: StorageTarget) {
  const cacheKey = JSON.stringify({
    endpoint: target.endpoint,
    accessKey: target.accessKey,
    bucket: target.bucket
  });

  if (minioClientCache.has(cacheKey)) {
    return minioClientCache.get(cacheKey)!;
  }

  const endpoint = new URL(target.endpoint);
  const client = new MinioClient({
    endPoint: endpoint.hostname,
    port: endpoint.port ? Number(endpoint.port) : endpoint.protocol === "https:" ? 443 : 80,
    useSSL: endpoint.protocol === "https:",
    accessKey: target.accessKey,
    secretKey: target.secretKey,
    region: target.region || undefined
  });

  minioClientCache.set(cacheKey, client);
  return client;
}

export async function getStorageProvider(tenantId?: string) {
  const target = await getTenantStorageTarget(tenantId);
  return target.provider;
}

export async function ensureLocalStorageRoot() {
  await mkdir(getLocalStorageRoot(), { recursive: true });
}

export async function storeLocalPlaceholder(storageKey: string, content: string) {
  return storeLocalFile(storageKey, Buffer.from(content, "utf8"));
}

export async function storeLocalFile(storageKey: string, content: Buffer | string) {
  await ensureLocalStorageRoot();
  const target = getLocalStoragePath(storageKey);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, content);
  return target;
}

export async function resolveAssetUrl(storageKey: string, tenantId?: string) {
  const target = await getTenantStorageTarget(tenantId);

  if (target.provider === "MINIO") {
    const base = target.publicBaseUrl.trim() || target.endpoint.trim();
    return `${base.replace(/\/$/, "")}/${target.bucket}/${storageKey}`;
  }

  return `${getApiOrigin()}/local-assets/${storageKey}`;
}

export async function storeStorageObject(input: StorageUploadInput) {
  const target = await getTenantStorageTarget(input.tenantId);

  if (target.provider === "MINIO" && isMinioEnabled(target)) {
    const client = getMinioClient(target);
    const exists = await client.bucketExists(target.bucket);
    if (!exists) {
      await client.makeBucket(target.bucket, target.region || "us-east-1");
    }

    await client.putObject(target.bucket, input.storageKey, input.body, input.body.length, {
      "Content-Type": input.contentType
    });

    return {
      provider: "MINIO" as const,
      bucket: target.bucket,
      storageKey: input.storageKey,
      publicUrl: await resolveAssetUrl(input.storageKey, input.tenantId),
      sizeBytes: input.body.byteLength
    };
  }

  await storeLocalFile(input.storageKey, input.body);
  return {
    provider: "LOCAL" as const,
    bucket: target.bucket,
    storageKey: input.storageKey,
    publicUrl: await resolveAssetUrl(input.storageKey, input.tenantId),
    sizeBytes: input.body.byteLength
  };
}

export async function getSignedUploadUrl(tenantId: string, storageKey: string, expiresInSeconds = 900) {
  const target = await getTenantStorageTarget(tenantId);

  if (target.provider !== "MINIO" || !isMinioEnabled(target)) {
    return {
      provider: "LOCAL",
      storageKey,
      uploadUrl: await resolveAssetUrl(storageKey, tenantId)
    };
  }

  const client = getMinioClient(target);
  return {
    provider: "MINIO",
    storageKey,
    uploadUrl: await client.presignedPutObject(target.bucket, storageKey, expiresInSeconds)
  };
}

export async function getSignedDownloadUrl(tenantId: string, storageKey: string, expiresInSeconds = 900) {
  const target = await getTenantStorageTarget(tenantId);

  if (target.provider !== "MINIO" || !isMinioEnabled(target)) {
    return {
      provider: "LOCAL",
      storageKey,
      downloadUrl: await resolveAssetUrl(storageKey, tenantId)
    };
  }

  const client = getMinioClient(target);
  return {
    provider: "MINIO",
    storageKey,
    downloadUrl: await client.presignedGetObject(target.bucket, storageKey, expiresInSeconds)
  };
}

export async function getStorageStatus(tenantId?: string) {
  const target = await getTenantStorageTarget(tenantId);
  return {
    provider: target.provider,
    bucket: target.bucket,
    region: target.region,
    endpoint: target.endpoint || null,
    publicBaseUrl: target.publicBaseUrl || null,
    localRoot: getLocalStorageRoot(),
    minioConfigured: target.provider === "MINIO" && isMinioEnabled(target)
  };
}

export async function initiateMultipartUpload(tenantId: string, storageKey: string, metadata?: Record<string, string>) {
  const target = await getTenantStorageTarget(tenantId);

  if (target.provider !== "MINIO" || !isMinioEnabled(target)) {
    return { provider: "LOCAL" as const, uploadId: null as string | null, storageKey };
  }

  const client = getMinioClient(target);
  const uploadId = await client.initiateNewMultipartUpload(target.bucket, storageKey, metadata ?? {});
  return { provider: "MINIO" as const, uploadId, storageKey };
}

export async function getMultipartPresignedPartUrls(
  tenantId: string,
  storageKey: string,
  uploadId: string,
  partCount: number,
  expiresInSeconds = 900
) {
  const target = await getTenantStorageTarget(tenantId);

  if (target.provider !== "MINIO" || !isMinioEnabled(target)) {
    const baseUrl = await resolveAssetUrl(storageKey, tenantId);
    const parts = Array.from({ length: partCount }, (_, index) => ({
      partNumber: index + 1,
      url: `${baseUrl}#local-fallback-part-${index + 1}`
    }));
    return { provider: "LOCAL" as const, parts };
  }

  const client = getMinioClient(target);
  const parts = await Promise.all(
    Array.from({ length: partCount }, async (_, index) => {
      const partNumber = index + 1;
      const url = await client.presignedUrl(
        "PUT",
        target.bucket,
        storageKey,
        expiresInSeconds,
        { uploadId, partNumber: String(partNumber) }
      );
      return { partNumber, url };
    })
  );

  return { provider: "MINIO" as const, parts };
}

export async function completeMultipartUpload(
  tenantId: string,
  storageKey: string,
  uploadId: string,
  parts: { part: number; etag?: string }[]
) {
  const target = await getTenantStorageTarget(tenantId);

  if (target.provider !== "MINIO" || !isMinioEnabled(target)) {
    return { provider: "LOCAL" as const, storageKey, publicUrl: await resolveAssetUrl(storageKey, tenantId) };
  }

  const client = getMinioClient(target);
  await client.completeMultipartUpload(target.bucket, storageKey, uploadId, parts);
  return { provider: "MINIO" as const, storageKey, publicUrl: await resolveAssetUrl(storageKey, tenantId) };
}

export async function abortMultipartUpload(tenantId: string, storageKey: string, uploadId: string) {
  const target = await getTenantStorageTarget(tenantId);

  if (target.provider !== "MINIO" || !isMinioEnabled(target)) {
    return { provider: "LOCAL" as const, storageKey };
  }

  const client = getMinioClient(target);
  await client.abortMultipartUpload(target.bucket, storageKey, uploadId);
  return { provider: "MINIO" as const, storageKey };
}
