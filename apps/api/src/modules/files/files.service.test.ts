import { describe, expect, it, vi, beforeEach } from "vitest";
import { filesService } from "./files.service";
import { prisma } from "../../lib/prisma";
import * as storage from "../../lib/storage";

vi.mock("../../lib/prisma", () => ({
  prisma: {
    fileAsset: {
      findMany: vi.fn(),
      create: vi.fn(),
      findFirst: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    }
  }
}));

vi.mock("../../lib/storage", () => ({
  getStorageProvider: vi.fn(),
  getStorageStatus: vi.fn(),
  resolveAssetUrl: vi.fn(),
  storeLocalPlaceholder: vi.fn(),
  storeStorageObject: vi.fn(),
  getSignedUploadUrl: vi.fn(),
  getSignedDownloadUrl: vi.fn(),
}));

describe("filesService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-04-01T12:00:00Z"));
  });

  const mockSession = {
    user: { id: "user-1", email: "test@example.com", role: "ADMIN", name: "Test User" },
    tenant: { id: "tenant-1", slug: "test-tenant", name: "Test Tenant" },
  } as any;

  describe("listAssets", () => {
    it("should return a list of file assets", async () => {
      const mockAssets = [{ id: "asset-1", name: "test.png" }];
      vi.mocked(prisma.fileAsset.findMany).mockResolvedValue(mockAssets as any);

      const result = await filesService.listAssets(mockSession);

      expect(prisma.fileAsset.findMany).toHaveBeenCalledWith({
        where: { tenantId: "tenant-1" },
        orderBy: { createdAt: "desc" },
        take: 50
      });
      expect(result).toEqual(mockAssets);
    });
  });

  describe("createAsset", () => {
    it("should create a local file asset and log the audit", async () => {
      vi.mocked(storage.getStorageProvider).mockResolvedValue("LOCAL");
      vi.mocked(storage.resolveAssetUrl).mockResolvedValue("http://localhost/test.png");
      vi.mocked(storage.getStorageStatus).mockResolvedValue({ bucket: "local-bucket" } as any);
      vi.mocked(storage.storeLocalPlaceholder).mockResolvedValue(undefined);

      const mockCreatedAsset = { id: "asset-1", name: "test.png", storageKey: "general/test-tenant/1775044800000-test.png", provider: "LOCAL" };
      vi.mocked(prisma.fileAsset.create).mockResolvedValue(mockCreatedAsset as any);
      vi.mocked(prisma.auditLog.create).mockResolvedValue({} as any);

      const result = await filesService.createAsset(mockSession, {
        name: "test.png",
        contentType: "image/png",
        sizeBytes: 1024,
        folder: "general"
      });

      expect(storage.storeLocalPlaceholder).toHaveBeenCalledWith(
        "general/test-tenant/1775044800000-test.png",
        "StepUp local placeholder asset for test.png\nGenerated at 2026-04-01T12:00:00.000Z"
      );
      expect(prisma.fileAsset.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenantId: "tenant-1",
          name: "test.png",
          storageKey: "general/test-tenant/1775044800000-test.png",
          bucket: "local-bucket",
          provider: "LOCAL",
          contentType: "image/png",
          sizeBytes: 1024,
          status: "READY",
          publicUrl: "http://localhost/test.png",
          metadataJson: {
            folder: "general",
            placeholder: true
          },
          createdBy: "user-1"
        })
      });
      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: "files.asset.create",
          entityId: "asset-1"
        })
      });
      expect(result).toEqual(mockCreatedAsset);
    });

    it("should create a non-local file asset without placeholder", async () => {
      vi.mocked(storage.getStorageProvider).mockResolvedValue("MINIO");
      vi.mocked(storage.resolveAssetUrl).mockResolvedValue("https://s3.example.com/test.png");
      vi.mocked(storage.getStorageStatus).mockResolvedValue({ bucket: "s3-bucket" } as any);

      const mockCreatedAsset = { id: "asset-1", name: "test.png", storageKey: "general/test-tenant/1775044800000-test.png", provider: "MINIO" };
      vi.mocked(prisma.fileAsset.create).mockResolvedValue(mockCreatedAsset as any);
      vi.mocked(prisma.auditLog.create).mockResolvedValue({} as any);

      const result = await filesService.createAsset(mockSession, {
        name: "test.png",
        contentType: "image/png",
        sizeBytes: 1024,
        folder: "general"
      });

      expect(storage.storeLocalPlaceholder).not.toHaveBeenCalled();
      expect(prisma.fileAsset.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          provider: "MINIO",
          bucket: "s3-bucket",
          metadataJson: {
            folder: "general",
            placeholder: false
          }
        })
      });
      expect(result).toEqual(mockCreatedAsset);
    });
  });

  describe("uploadAsset", () => {
    it("should upload and create an asset from base64", async () => {
      const mockStored = {
        bucket: "s3-bucket",
        provider: "MINIO",
        publicUrl: "https://s3.example.com/test.txt"
      };
      vi.mocked(storage.storeStorageObject).mockResolvedValue(mockStored as any);

      const mockCreatedAsset = { id: "asset-1", name: "test.txt", storageKey: "general/test-tenant/1775044800000-test.txt", provider: "MINIO" };
      vi.mocked(prisma.fileAsset.create).mockResolvedValue(mockCreatedAsset as any);
      vi.mocked(prisma.auditLog.create).mockResolvedValue({} as any);

      const result = await filesService.uploadAsset(mockSession, {
        name: "test.txt",
        contentType: "text/plain",
        sizeBytes: 13,
        folder: "general",
        contentBase64: Buffer.from("hello world").toString("base64")
      });

      expect(storage.storeStorageObject).toHaveBeenCalledWith({
        tenantId: "tenant-1",
        storageKey: "general/test-tenant/1775044800000-test.txt",
        body: expect.any(Buffer),
        contentType: "text/plain"
      });
      expect(prisma.fileAsset.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          name: "test.txt",
          contentType: "text/plain",
          bucket: "s3-bucket",
          provider: "MINIO",
          publicUrl: "https://s3.example.com/test.txt",
          status: "READY",
          metadataJson: {
            folder: "general",
            uploadMode: "direct-base64"
          }
        })
      });
      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: "files.asset.upload",
          entityId: "asset-1"
        })
      });
      expect(result).toEqual(mockCreatedAsset);
    });
  });

  describe("createSignedUpload", () => {
    it("should create a signed upload URL for MinIO", async () => {
      const mockSigned = { url: "https://s3.example.com/upload", provider: "MINIO" };
      vi.mocked(storage.getSignedUploadUrl).mockResolvedValue(mockSigned as any);
      vi.mocked(storage.resolveAssetUrl).mockResolvedValue("https://s3.example.com/test.jpg");
      vi.mocked(storage.getStorageStatus).mockResolvedValue({ bucket: "s3-bucket" } as any);

      const mockCreatedAsset = { id: "asset-1", name: "test.jpg" };
      vi.mocked(prisma.fileAsset.create).mockResolvedValue(mockCreatedAsset as any);

      const result = await filesService.createSignedUpload(mockSession, {
        name: "test.jpg",
        contentType: "image/jpeg",
        sizeBytes: 1024,
        folder: "uploads",
        expiresInSeconds: 3600
      });

      expect(storage.storeLocalPlaceholder).not.toHaveBeenCalled();
      expect(storage.getSignedUploadUrl).toHaveBeenCalledWith("tenant-1", "uploads/test-tenant/1775044800000-test.jpg", 3600);
      expect(prisma.fileAsset.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          status: "PENDING_UPLOAD",
          metadataJson: {
            folder: "uploads",
            uploadMode: "signed-url",
            expiresInSeconds: 3600
          }
        })
      });
      expect(result).toEqual({ asset: mockCreatedAsset, upload: mockSigned });
    });

    it("should create a local placeholder signed upload", async () => {
      const mockSigned = { url: "http://localhost/upload", provider: "LOCAL" };
      vi.mocked(storage.getSignedUploadUrl).mockResolvedValue(mockSigned as any);
      vi.mocked(storage.resolveAssetUrl).mockResolvedValue("http://localhost/test.jpg");
      vi.mocked(storage.getStorageStatus).mockResolvedValue({ bucket: "local-bucket" } as any);
      vi.mocked(storage.storeLocalPlaceholder).mockResolvedValue(undefined);

      const mockCreatedAsset = { id: "asset-1", name: "test.jpg" };
      vi.mocked(prisma.fileAsset.create).mockResolvedValue(mockCreatedAsset as any);

      const result = await filesService.createSignedUpload(mockSession, {
        name: "test.jpg",
        contentType: "image/jpeg",
        sizeBytes: 1024,
        folder: "uploads",
        expiresInSeconds: 3600
      });

      expect(storage.storeLocalPlaceholder).toHaveBeenCalledWith(
        "uploads/test-tenant/1775044800000-test.jpg",
        "StepUp local asset reserved for test.jpg\nGenerated at 2026-04-01T12:00:00.000Z"
      );
      expect(prisma.fileAsset.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          status: "READY",
          metadataJson: {
            folder: "uploads",
            uploadMode: "local-placeholder",
            expiresInSeconds: 3600
          }
        })
      });
      expect(result).toEqual({ asset: mockCreatedAsset, upload: mockSigned });
    });
  });

  describe("getDownloadLink", () => {
    it("should return a download link for an existing asset", async () => {
      const mockAsset = { id: "asset-1", name: "test.pdf", tenantId: "tenant-1", storageKey: "general/test-tenant/123.pdf", provider: "S3" };
      vi.mocked(prisma.fileAsset.findFirst).mockResolvedValue(mockAsset as any);
      vi.mocked(storage.getSignedDownloadUrl).mockResolvedValue({ url: "https://s3.example.com/download" } as any);

      const result = await filesService.getDownloadLink(mockSession, "asset-1");

      expect(prisma.fileAsset.findFirst).toHaveBeenCalledWith({
        where: { id: "asset-1", tenantId: "tenant-1" }
      });
      expect(storage.getSignedDownloadUrl).toHaveBeenCalledWith("tenant-1", "general/test-tenant/123.pdf");
      expect(result).toEqual({
        url: "https://s3.example.com/download",
        assetId: "asset-1",
        name: "test.pdf",
        fileProvider: "S3"
      });
    });

    it("should throw an error if asset not found", async () => {
      vi.mocked(prisma.fileAsset.findFirst).mockResolvedValue(null);

      await expect(filesService.getDownloadLink(mockSession, "asset-unknown")).rejects.toThrow("File asset not found.");
    });
  });
});
