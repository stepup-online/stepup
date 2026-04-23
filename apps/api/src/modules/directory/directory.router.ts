import type { FastifyInstance } from "fastify";
import { requirePermission } from "../../plugins/auth";
import { directoryQuerySchema, exportDirectoryQuerySchema } from "./directory.schema";
import { directoryService } from "./directory.service";

export async function directoryRouter(server: FastifyInstance) {
  server.get("/api/v1/directory", async (request, reply) => {
    if (!requirePermission(request, reply, ["users.read"])) {
      return;
    }

    const parsed = directoryQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid directory query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await directoryService.listDirectory(request.session!, parsed.data));
  });

  server.get("/api/v1/directory/report", async (request, reply) => {
    if (!requirePermission(request, reply, ["users.read"])) {
      return;
    }

    const parsed = directoryQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid directory report query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await directoryService.getReport(request.session!, parsed.data));
  });

  server.get("/api/v1/directory/export", async (request, reply) => {
    if (!requirePermission(request, reply, ["users.read"])) {
      return;
    }

    const parsed = exportDirectoryQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid directory export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await directoryService.exportData(request.session!, parsed.data));
  });
}
