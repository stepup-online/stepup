import { FastifyInstance } from "fastify";

export async function storeRouter(fastify: FastifyInstance) {
  fastify.get("/", async (request, reply) => {
    return { success: true, app: "store" };
  });
}
