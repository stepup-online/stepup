import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import { searchQuerySchema } from "./search.schema";
import { searchService } from "./search.service";

export async function searchRouter(server: FastifyInstance) {
  server.get("/api/v1/search", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = searchQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid search query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(await searchService.search(request.session!, parsed.data));
    } catch (error) {
      return reply.code(500).send({
        message: error instanceof Error ? error.message : "Unable to run tenant search."
      });
    }
  });
}
