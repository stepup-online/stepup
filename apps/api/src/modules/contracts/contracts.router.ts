import { FastifyInstance } from "fastify";

export async function contractsRouter(fastify: FastifyInstance) {
  fastify.get("/", async (request, reply) => {
    return { success: true, app: "contracts" };
  });
}
