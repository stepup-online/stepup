import type { FastifyInstance } from "fastify";
import { requirePermission, requireSession } from "../../plugins/auth";
import {
  createFileAssetSchema,
  createSignedUploadSchema,
  uploadFileAssetSchema
} from "./files.schema";
import { filesService } from "./files.service";

export async function filesRouter(server: FastifyInstance) {
  server.get("/api/v1/files", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.read"])) {
      return;
    }

    return reply.send(await filesService.listAssets(request.session!));
  });

  server.post("/api/v1/files", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.manage"])) {
      return;
    }

    const parsed = createFileAssetSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid file asset payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await filesService.createAsset(request.session!, parsed.data));
  });

  server.post("/api/v1/files/upload", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.manage"])) {
      return;
    }

    const parsed = uploadFileAssetSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid file upload payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await filesService.uploadAsset(request.session!, parsed.data));
  });

  server.post("/api/v1/files/signed-upload", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.manage"])) {
      return;
    }

    const parsed = createSignedUploadSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid signed upload payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await filesService.createSignedUpload(request.session!, parsed.data));
  });

  server.get("/api/v1/files/:id/download-url", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await filesService.getDownloadLink(request.session!, String((request.params as { id: string }).id))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to resolve download URL.";
      return reply.code(message === "File asset not found." ? 404 : 400).send({ message });
    }
  });

  server.get("/api/v1/files/storage-status", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await filesService.getStorageStatus(request.session!));
  });
}
