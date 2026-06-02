import { FastifyInstance } from "fastify";

export async function bookingRouter(fastify: FastifyInstance) {
  fastify.get("/", async (request, reply) => {
    return { success: true, app: "booking" };
  });
}
