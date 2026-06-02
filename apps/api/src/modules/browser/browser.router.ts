import { FastifyInstance } from "fastify";

export async function browserRouter(fastify: FastifyInstance) {
  fastify.get("/", async (request, reply) => {
    return { success: true, app: "browser" };
  });
}
