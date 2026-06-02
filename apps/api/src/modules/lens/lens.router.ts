import { FastifyInstance } from "fastify";

export async function lensRouter(fastify: FastifyInstance) {
  fastify.get("/", async (request, reply) => {
    return { success: true, app: "lens" };
  });
}
