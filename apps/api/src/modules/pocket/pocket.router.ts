import { FastifyInstance } from "fastify";

export async function pocketRouter(fastify: FastifyInstance) {
  fastify.get("/", async (request, reply) => {
    return { success: true, app: "pocket" };
  });
}
