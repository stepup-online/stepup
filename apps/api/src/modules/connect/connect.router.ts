import { FastifyInstance } from "fastify";
import { connectService } from "./connect.service";

export async function connectRouter(fastify: FastifyInstance) {
  fastify.get("/status", async (request, reply) => {
    const status = await connectService.getStatus();
    return reply.send({ status });
  });
}