import { createReadStream } from "node:fs";
import path from "node:path";
import { stat } from "node:fs/promises";
import type { FastifyInstance } from "fastify";
import { requirePermission, requireSession } from "../../plugins/auth";
import { getLocalStoragePath } from "../../lib/storage";
import {
  multipartAbortSchema,
  multipartCompleteSchema,
  multipartInitSchema,
  multipartUrlsSchema,
  signedDownloadSchema,
  signedUploadSchema
} from "./storage.schema";
import { storageService } from "./storage.service";

function getContentType(storageKey: string) {
  const extension = path.extname(storageKey).toLowerCase();

  if (extension === ".pdf") return "application/pdf";
  if (extension === ".xlsx") {
    return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  }
  if (extension === ".csv") return "text/csv; charset=utf-8";
  if (extension === ".json") return "application/json";
  return "application/octet-stream";
}

export async function storageRouter(server: FastifyInstance) {
  server.get("/local-assets/*", async (request, reply) => {
    const storageKey = String((request.params as { "*": string })["*"] ?? "").trim();

    if (!storageKey) {
      return reply.code(404).send({ message: "Asset not found." });
    }

    const resolved = getLocalStoragePath(storageKey);
    const root = getLocalStoragePath("");

    if (!resolved.startsWith(root + path.sep) && resolved !== root) {
      return reply.code(400).send({ message: "Invalid asset path." });
    }

    try {
      await stat(resolved);
      return reply
        .header("Cache-Control", "public, max-age=31536000, immutable")
        .type(getContentType(storageKey))
        .send(createReadStream(resolved));
    } catch {
      return reply.code(404).send({ message: "Asset not found." });
    }
  });

  server.get("/api/v1/storage/status", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await storageService.getStatus(request.session!));
  });

  server.post("/api/v1/storage/signed-upload", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.manage"])) {
      return;
    }

    const parsed = signedUploadSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid signed upload payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await storageService.createSignedUpload(request.session!, parsed.data));
  });

  server.post("/api/v1/storage/signed-download", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = signedDownloadSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid signed download payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await storageService.createSignedDownload(request.session!, parsed.data));
  });

  server.post("/api/v1/storage/multipart-init", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.manage"])) {
      return;
    }

    const parsed = multipartInitSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid multipart init payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await storageService.initiateMultipart(request.session!, parsed.data));
  });

  server.post("/api/v1/storage/multipart-urls", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.manage"])) {
      return;
    }

    const parsed = multipartUrlsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid multipart URLs payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await storageService.getMultipartPartUrls(request.session!, parsed.data));
  });

  server.post("/api/v1/storage/multipart-complete", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.manage"])) {
      return;
    }

    const parsed = multipartCompleteSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid multipart complete payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await storageService.completeMultipart(request.session!, parsed.data));
  });

  server.post("/api/v1/storage/multipart-abort", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.manage"])) {
      return;
    }

    const parsed = multipartAbortSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid multipart abort payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await storageService.abortMultipart(request.session!, parsed.data));
  });
}
