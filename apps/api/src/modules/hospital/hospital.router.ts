import { FastifyInstance } from "fastify";

export async function hospitalRouter(fastify: FastifyInstance) {
  fastify.get("/", async (request, reply) => {
    return { success: true, app: "hospital" };
  });
}
