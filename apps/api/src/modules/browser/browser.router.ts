import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import { createSchema } from "./browser.schema";
import { service } from "./browser.service";

export async function browserRouter(server: FastifyInstance) {
  server.get("/api/v1/browser", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await service.list(request.session!));
  });

  server.post("/api/v1/browser", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await service.create(request.session!, parsed.data));
  });
}
