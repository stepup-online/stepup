import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import { createWorkbookSchema, updateWorkbookSchema } from "./sheet.schema";
import { sheetService } from "./sheet.service";

export async function sheetRouter(server: FastifyInstance) {
  server.get("/api/v1/sheet/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await sheetService.getOpsQueue(request.session!));
  });
  server.get("/api/v1/sheet/workbooks", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await sheetService.listWorkbooks(request.session!));
  });
  server.get("/api/v1/sheet/workbooks/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await sheetService.getWorkbookReadiness(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load workbook readiness.";
      return reply.code(message === "Workbook not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/sheet/workbooks", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createWorkbookSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid workbook payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await sheetService.createWorkbook(request.session!, parsed.data));
  });
  server.put("/api/v1/sheet/workbooks/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateWorkbookSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid workbook update payload.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await sheetService.updateWorkbook(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update workbook.";
      return reply.code(message === "Workbook not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/sheet/workbooks/:id/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const format = String((request.query as { format?: string }).format ?? "csv").toLowerCase();
    if (format !== "csv" && format !== "json") {
      return reply.code(400).send({ message: "Export format must be csv or json." });
    }
    try {
      const exported = await sheetService.exportWorkbook(
        request.session!,
        String((request.params as { id: string }).id),
        format
      );
      reply.header("content-type", exported.contentType);
      reply.header("content-disposition", `attachment; filename=\"${exported.fileName}\"`);
      return reply.send(exported.body);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export workbook.";
      return reply.code(message === "Workbook not found." ? 404 : 409).send({ message });
    }
  });
}
