import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createWriterDocumentSchema,
  listWriterDocumentsQuerySchema,
  updateWriterCollaboratorSchema,
  updateWriterDocumentSchema,
  updateWriterShareSchema,
  writerCollaboratorSchema,
  writerCommentSchema,
  writerExportQuerySchema,
  writerSuiteExportQuerySchema,
  writerTemplateActionSchema
} from "./writer.schema";
import { writerService } from "./writer.service";

export async function writerRouter(server: FastifyInstance) {
  server.get("/api/v1/writer/public/:shareToken", async (request, reply) => {
    try {
      return reply.send(await writerService.getPublicDocument(String((request.params as { shareToken: string }).shareToken)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load public writer document.";
      return reply.code(message === "Writer document not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/writer/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await writerService.getSummary(request.session!));
  });

  server.get("/api/v1/writer/templates", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await writerService.listTemplates());
  });

  server.get("/api/v1/writer/report", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await writerService.getSuiteReport(request.session!));
  });

  server.get("/api/v1/writer/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = writerSuiteExportQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid writer suite export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await writerService.exportData(request.session!, parsed.data));
  });

  server.get("/api/v1/writer/documents", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = listWriterDocumentsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid writer document query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await writerService.listDocuments(request.session!, parsed.data));
  });

  server.post("/api/v1/writer/documents", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createWriterDocumentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid writer document payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.code(201).send(await writerService.createDocument(request.session!, parsed.data));
  });

  server.post("/api/v1/writer/documents/from-template", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = writerTemplateActionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid writer template payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await writerService.createDocumentFromTemplate(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create writer document from template.";
      return reply.code(message === "Writer template not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/writer/documents/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateWriterDocumentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid writer update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(await writerService.updateDocument(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update writer document.";
      return reply.code(message === "Writer document not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/writer/documents/:id/template", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = writerTemplateActionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid writer template payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(await writerService.applyTemplate(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to apply writer template.";
      return reply.code(message === "Writer document not found." || message === "Writer template not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/writer/documents/:id/comments", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await writerService.listComments(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load writer comments.";
      return reply.code(message === "Writer document not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/writer/documents/:id/comments", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = writerCommentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid writer comment payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(
        await writerService.addComment(request.session!, String((request.params as { id: string }).id), parsed.data)
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to add writer comment.";
      return reply.code(message === "Writer document not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/writer/documents/:id/comments/:commentId", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      await writerService.deleteComment(
        request.session!,
        String((request.params as { id: string }).id),
        String((request.params as { commentId: string }).commentId)
      );
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete writer comment.";
      return reply.code(message === "Writer document not found." || message === "Writer comment not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/writer/documents/:id/changes", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await writerService.listChanges(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load writer changes.";
      return reply.code(message === "Writer document not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/writer/documents/:id/changes/:changeId/revert", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await writerService.revertChange(
          request.session!,
          String((request.params as { id: string }).id),
          String((request.params as { changeId: string }).changeId)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to revert writer change.";
      return reply.code(message === "Writer document not found." || message === "Writer change not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/writer/documents/:id/collaborators", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await writerService.listCollaborators(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load writer collaborators.";
      return reply.code(message === "Writer document not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/writer/documents/:id/collaborators", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = writerCollaboratorSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid writer collaborator payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(
        await writerService.addCollaborator(request.session!, String((request.params as { id: string }).id), parsed.data)
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to add writer collaborator.";
      return reply.code(message === "Writer document not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/writer/documents/:id/collaborators/:collaboratorId", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateWriterCollaboratorSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid writer collaborator update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await writerService.updateCollaborator(
          request.session!,
          String((request.params as { id: string }).id),
          String((request.params as { collaboratorId: string }).collaboratorId),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update writer collaborator.";
      return reply.code(message === "Writer document not found." || message === "Writer collaborator not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/writer/documents/:id/collaborators/:collaboratorId", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      await writerService.deleteCollaborator(
        request.session!,
        String((request.params as { id: string }).id),
        String((request.params as { collaboratorId: string }).collaboratorId)
      );
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete writer collaborator.";
      return reply.code(message === "Writer document not found." || message === "Writer collaborator not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/writer/documents/:id/report", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await writerService.getDocumentReport(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load writer report.";
      return reply.code(message === "Writer document not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/writer/documents/:id/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = writerExportQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid writer export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      const exportResult = await writerService.exportDocument(
        request.session!,
        String((request.params as { id: string }).id),
        parsed.data
      );
      return reply
        .header("Content-Type", exportResult.contentType)
        .header("Content-Disposition", `attachment; filename="${exportResult.filename}"`)
        .send(exportResult.body);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export writer document.";
      return reply.code(message === "Writer document not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/writer/documents/:id/share", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateWriterShareSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid writer share payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(await writerService.updateShare(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update writer share.";
      return reply.code(message === "Writer document not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/writer/documents/:id/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.code(201).send(await writerService.duplicateDocument(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate writer document.";
      return reply.code(message === "Writer document not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/writer/documents/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      await writerService.deleteDocument(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete writer document.";
      return reply.code(message === "Writer document not found." ? 404 : 409).send({ message });
    }
  });
}
