import { FastifyInstance } from "fastify";

export async function mcpServerRouter(fastify: FastifyInstance) {
  fastify.get("/", async (request, reply) => {
    return { success: true, app: "mcp-server" };
  });
}
