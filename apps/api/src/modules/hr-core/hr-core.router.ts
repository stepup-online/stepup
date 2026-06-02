import { FastifyInstance } from "fastify";

export async function hrCoreRouter(fastify: FastifyInstance) {
  fastify.get("/", async (request, reply) => {
    return { success: true, app: "hr-core" };
  });
}
