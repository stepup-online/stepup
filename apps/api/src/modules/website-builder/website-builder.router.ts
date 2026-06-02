import { FastifyInstance } from "fastify";

export async function websiteBuilderRouter(fastify: FastifyInstance) {
  fastify.get("/", async (request, reply) => {
    return { success: true, app: "website-builder" };
  });
}
