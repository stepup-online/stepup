import type { FastifyInstance } from "fastify";
import { verticalPacksService } from "./vertical-packs.service";

export async function verticalPacksRouter(server: FastifyInstance) {
  server.get("/api/v1/vertical-packs", async (_request, reply) => {
    return reply.send(await verticalPacksService.listPacks());
  });

  server.get("/api/v1/vertical-packs/:slug", async (request, reply) => {
    try {
      return reply.send(
        await verticalPacksService.getPack(String((request.params as { slug: string }).slug))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load vertical pack.";
      return reply.code(message === "Vertical pack not found." ? 404 : 409).send({ message });
    }
  });
}
