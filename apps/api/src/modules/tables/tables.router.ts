import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createTableRowSchema,
  createTableSchema,
  exportTableQuerySchema,
  importTableRowsSchema,
  listTableRowsQuerySchema,
  rotateTableAccessSchema,
  updateTableConfigSchema,
  updateTableRowSchema
} from "./tables.schema";
import { tablesService } from "./tables.service";

export async function tablesRouter(server: FastifyInstance) {
  server.get("/api/v1/tables/summary", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await tablesService.getSummary(request.session!));
  });
  server.get("/api/v1/tables/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await tablesService.getOpsQueue(request.session!));
  });

  server.get("/api/v1/tables", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const query = request.query as { q?: string };
    return reply.send(await tablesService.listTables(request.session!, query.q));
  });

  server.get("/api/v1/tables/:id/rows", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = listTableRowsQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid table rows query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await tablesService.getRows(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load table rows.";
      return reply.code(message === "Table not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/tables/:id/report", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(await tablesService.getTableReport(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load table report.";
      return reply.code(message === "Table not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/tables/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(await tablesService.getReadiness(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load table readiness.";
      return reply.code(message === "Table not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/tables/:id/config", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(await tablesService.getConfig(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load table config.";
      return reply.code(message === "Table not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/tables/:id/automation", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(await tablesService.getAutomation(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load table automation.";
      return reply.code(message === "Table not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/tables/:id/generated-api", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await tablesService.getGeneratedApiManifest(request.session!, String((request.params as { id: string }).id))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load generated API manifest.";
      return reply.code(message === "Table not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/tables/:id/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.code(201).send(
        await tablesService.duplicateTable(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate table.";
      return reply.code(message === "Table not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/tables/:id/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportTableQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid table export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      const body = await tablesService.exportTable(
        request.session!,
        String((request.params as { id: string }).id),
        parsed.data.format
      );
      const filename = `stepup-table.${parsed.data.format}`;
      const contentType =
        parsed.data.format === "json" ? "application/json; charset=utf-8" : "text/csv; charset=utf-8";
      return reply.header("content-type", contentType).header("content-disposition", `attachment; filename="${filename}"`).send(body);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export table.";
      return reply.code(message === "Table not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/tables/:id/import", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = importTableRowsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid table import payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await tablesService.importRows(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data.csv
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to import rows.";
      const code = message === "Table not found." || message === "CSV needs a header row." ? 404 : 409;
      return reply.code(code).send({ message });
    }
  });

  server.put("/api/v1/tables/:id/config", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateTableConfigSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid table config payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await tablesService.updateConfig(request.session!, String((request.params as { id: string }).id), parsed.data)
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update table config.";
      return reply.code(message === "Table not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/tables/:id/access", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = rotateTableAccessSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid table access payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await tablesService.rotateAccess(request.session!, String((request.params as { id: string }).id), parsed.data)
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to rotate table access.";
      return reply.code(message === "Table not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/tables", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createTableSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid table payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(await tablesService.createTable(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create table.";
      return reply.code(409).send({ message });
    }
  });

  server.post("/api/v1/tables/:id/rows", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createTableRowSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid table row payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await tablesService.createRow(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create row.";
      const code = message === "Table not found." ? 404 : 409;
      return reply.code(code).send({ message });
    }
  });

  server.delete("/api/v1/tables/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      await tablesService.deleteTable(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete table.";
      return reply.code(message === "Table not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/tables/rows/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateTableRowSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid table row update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await tablesService.updateRow(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update row.";
      const code = message === "Row not found." ? 404 : 409;
      return reply.code(code).send({ message });
    }
  });

  server.post("/api/v1/tables/rows/:id/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.code(201).send(
        await tablesService.duplicateRow(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate row.";
      const code = message === "Row not found." ? 404 : 409;
      return reply.code(code).send({ message });
    }
  });

  server.delete("/api/v1/tables/rows/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      await tablesService.deleteRow(
        request.session!,
        String((request.params as { id: string }).id)
      );
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete row.";
      const code = message === "Row not found." ? 404 : 409;
      return reply.code(code).send({ message });
    }
  });

  server.get("/api/v1/tables/form/:token", async (request, reply) => {
    try {
      return reply.send(await tablesService.getPublicForm(String((request.params as { token: string }).token)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load public table form.";
      return reply.code(message === "Public table form not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/tables/form/:token/submit", async (request, reply) => {
    const parsed = createTableRowSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid public table submission payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await tablesService.submitPublicForm(String((request.params as { token: string }).token), parsed.data)
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to submit public table form.";
      const code =
        message === "Public table form not found." || message === "Public table form is disabled." ? 404 : 409;
      return reply.code(code).send({ message });
    }
  });

  server.get("/api/v1/tables/public/:token/rows", async (request, reply) => {
    try {
      return reply.send(await tablesService.getPublicRows(String((request.params as { token: string }).token)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load generated table API rows.";
      const code =
        message === "Generated table API not found." || message === "Generated table API read access is disabled."
          ? 404
          : 409;
      return reply.code(code).send({ message });
    }
  });

  server.post("/api/v1/tables/public/:token/rows", async (request, reply) => {
    const parsed = createTableRowSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid generated table API payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await tablesService.createPublicRow(String((request.params as { token: string }).token), parsed.data)
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create generated table API row.";
      const code =
        message === "Generated table API not found." || message === "Generated table API create access is disabled."
          ? 404
          : 409;
      return reply.code(code).send({ message });
    }
  });
}
