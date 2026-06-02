import { FastifyInstance } from "fastify";

export async function connectRouter(fastify: FastifyInstance) {
  fastify.get("/", async (request, reply) => {
    return { success: true, app: "connect" };
  });
}
