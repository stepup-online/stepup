import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import { addSlideSchema, createDeckSchema, updateDeckSchema, updateSlideSchema } from "./show.schema";
import { showService } from "./show.service";

export async function showRouter(server: FastifyInstance) {
  server.get("/api/v1/show/templates", async (_request, reply) => {
    return reply.send(showService.listTemplates());
  });
  server.get("/api/v1/show/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await showService.getOpsQueue(request.session!));
  });
  server.get("/api/v1/show/decks", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await showService.listDecks(request.session!));
  });
  server.get("/api/v1/show/decks/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await showService.getDeckReadiness(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load deck readiness.";
      return reply.code(message === "Deck not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/show/decks", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createDeckSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid deck payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await showService.createDeck(request.session!, parsed.data));
  });
  server.put("/api/v1/show/decks/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateDeckSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid deck update payload.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await showService.updateDeck(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update deck.";
      return reply.code(message === "Deck not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/show/slides", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = addSlideSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid slide payload.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.code(201).send(await showService.addSlide(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create slide.";
      return reply.code(message === "Deck not found." ? 404 : 409).send({ message });
    }
  });
  server.put("/api/v1/show/slides/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateSlideSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid slide update payload.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await showService.updateSlide(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update slide.";
      return reply.code(message === "Slide not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/show/decks/:id/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const format = String((request.query as { format?: string }).format ?? "html").toLowerCase();
    if (!["html", "txt", "json"].includes(format)) {
      return reply.code(400).send({ message: "Export format must be html, txt, or json." });
    }
    try {
      const exported = await showService.exportDeck(
        request.session!,
        String((request.params as { id: string }).id),
        format as "html" | "txt" | "json"
      );
      reply.header("content-type", exported.contentType);
      reply.header("content-disposition", `attachment; filename=\"${exported.fileName}\"`);
      return reply.send(exported.body);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export deck.";
      return reply.code(message === "Deck not found." ? 404 : 409).send({ message });
    }
  });
}
