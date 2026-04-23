import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createNotebookNoteSchema,
  exportNotebookNoteQuerySchema,
  exportNotebookSuiteQuerySchema,
  updateNotebookNoteSchema
} from "./notebook.schema";
import { notebookService } from "./notebook.service";

export async function notebookRouter(server: FastifyInstance) {
  server.get("/api/v1/notebook/public/notes/:id", async (request, reply) => {
    try {
      return reply.send(
        await notebookService.getPublicNote(String((request.params as { id: string }).id))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load public notebook note.";
      return reply.code(message === "Notebook note not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/notebook/notes", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const query = request.query as {
      q?: string;
      noteType?: string;
      reminderState?: "ALL" | "SCHEDULED" | "OVERDUE" | "NONE";
    };
    return reply.send(
      await notebookService.listNotes(request.session!, {
        query: query.q,
        noteType: query.noteType,
        reminderState: query.reminderState
      })
    );
  });
  server.get("/api/v1/notebook/report", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await notebookService.getSuiteReport(request.session!));
  });
  server.get("/api/v1/notebook/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportNotebookSuiteQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid notebook suite export query.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await notebookService.exportData(request.session!, parsed.data));
  });
  server.get("/api/v1/notebook/notes/:id/report", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await notebookService.getReport(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load notebook report.";
      return reply.code(message === "Notebook note not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/notebook/notes/:id/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportNotebookNoteQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) return reply.code(400).send({ message: "Invalid notebook export query.", errors: parsed.error.flatten().fieldErrors });
    try {
      const body = await notebookService.exportNote(request.session!, String((request.params as { id: string }).id), parsed.data.format);
      return reply
        .header("content-type", parsed.data.format === "json" ? "application/json; charset=utf-8" : "text/plain; charset=utf-8")
        .header("content-disposition", `attachment; filename="stepup-note.${parsed.data.format}"`)
        .send(body);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export notebook note.";
      return reply.code(message === "Notebook note not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/notebook/notes", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createNotebookNoteSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid notebook note payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await notebookService.createNote(request.session!, parsed.data));
  });
  server.put("/api/v1/notebook/notes/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateNotebookNoteSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid notebook note update payload.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await notebookService.updateNote(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update notebook note.";
      return reply.code(message === "Notebook note not found." ? 404 : 409).send({ message });
    }
  });
  server.delete("/api/v1/notebook/notes/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      await notebookService.deleteNote(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete notebook note.";
      return reply.code(message === "Notebook note not found." ? 404 : 409).send({ message });
    }
  });
}
