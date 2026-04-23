import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createDocumentCommentSchema,
  createDocumentSchema,
  listDocumentsQuerySchema,
  restoreDocumentVersionSchema,
  updateDocumentCollaborationSchema,
  updateDocumentCollaboratorStatusSchema,
  updateDocumentSchema,
  updateDocumentShareSchema
} from "./documents.schema";
import { documentsService } from "./documents.service";

export async function documentsRouter(server: FastifyInstance) {
  server.get("/api/v1/documents/summary", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await documentsService.getSummary(request.session!));
  });

  server.get("/api/v1/documents/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await documentsService.getOpsQueue(request.session!));
  });

  server.get("/api/v1/documents/share/:token", async (request, reply) => {
    try {
      return reply.send(
        await documentsService.getSharedDocument(String((request.params as { token: string }).token))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load shared document.";
      return reply.code(message === "Shared document not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/documents", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = listDocumentsQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid document list query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await documentsService.listDocuments(request.session!, parsed.data));
  });

  server.get("/api/v1/documents/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await documentsService.getDocumentDetail(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load document.";
      return reply.code(message === "Document not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/documents/:id/activity", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await documentsService.getDocumentActivity(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load document activity.";
      return reply.code(message === "Document not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/documents/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await documentsService.getDocumentReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load document readiness.";
      return reply.code(message === "Document not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/documents/:id/automation", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await documentsService.getDocumentAutomation(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load document automation.";
      return reply.code(message === "Document not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/documents/:id/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.code(201).send(
        await documentsService.duplicateDocument(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate document.";
      const code = message === "Document not found." ? 404 : 409;
      return reply.code(code).send({ message });
    }
  });

  server.get("/api/v1/documents/:id/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const format = String((request.query as { format?: string }).format ?? "html").toLowerCase();
    if (!["html", "txt", "md", "json"].includes(format)) {
      return reply.code(400).send({ message: "Export format must be html, txt, md, or json." });
    }

    try {
      const exported = await documentsService.exportDocument(
        request.session!,
        String((request.params as { id: string }).id),
        format as "html" | "txt" | "md" | "json"
      );
      reply.header("content-type", exported.contentType);
      reply.header("content-disposition", `attachment; filename=\"${exported.fileName}\"`);
      return reply.send(exported.body);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export document.";
      return reply.code(message === "Document not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/documents", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createDocumentSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid document payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(await documentsService.createDocument(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create document.";
      const code = message === "Parent document not found." ? 404 : 409;
      return reply.code(code).send({ message });
    }
  });

  server.put("/api/v1/documents/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateDocumentSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid document update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await documentsService.updateDocument(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update document.";
      const code =
        message === "Document not found." || message === "Parent document not found." ? 404 : 409;
      return reply.code(code).send({ message });
    }
  });

  server.post("/api/v1/documents/:id/comments", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createDocumentCommentSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid document comment payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await documentsService.createDocumentComment(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create document comment.";
      const code =
        message === "Document not found." || message === "Parent comment not found." ? 404 : 409;
      return reply.code(code).send({ message });
    }
  });

  server.delete("/api/v1/documents/:id/comments/:commentId", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await documentsService.deleteDocumentComment(
          request.session!,
          String((request.params as { id: string }).id),
          String((request.params as { commentId: string }).commentId)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete document comment.";
      const code =
        message === "Document not found." || message === "Document comment not found." ? 404 : 409;
      return reply.code(code).send({ message });
    }
  });

  server.post("/api/v1/documents/:id/share", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateDocumentShareSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid document share payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await documentsService.updateDocumentShare(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update document share.";
      return reply.code(message === "Document not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/documents/:id/collaboration", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateDocumentCollaborationSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid document collaboration payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await documentsService.updateDocumentCollaboration(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update document collaboration.";
      return reply.code(message === "Document not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/documents/:id/collaborators/:collaboratorId/status", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateDocumentCollaboratorStatusSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid document collaborator status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await documentsService.updateDocumentCollaboratorStatus(
          request.session!,
          String((request.params as { id: string }).id),
          String((request.params as { collaboratorId: string }).collaboratorId),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update document collaborator status.";
      const code =
        message === "Document not found." || message === "Document collaborator not found." ? 404 : 409;
      return reply.code(code).send({ message });
    }
  });

  server.post("/api/v1/documents/:id/restore-version", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = restoreDocumentVersionSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid restore version payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await documentsService.restoreDocumentVersion(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to restore document version.";
      const code =
        message === "Document not found." || message === "Document version not found." ? 404 : 409;
      return reply.code(code).send({ message });
    }
  });

  server.delete("/api/v1/documents/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      await documentsService.deleteDocument(
        request.session!,
        String((request.params as { id: string }).id)
      );
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete document.";
      const code = message === "Document not found." ? 404 : 409;
      return reply.code(code).send({ message });
    }
  });
}
