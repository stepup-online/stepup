import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  askAnalyticsSchema,
  createDashboardSchema,
  createWidgetSchema,
  exportAnalyticsQuerySchema,
  listWidgetsQuerySchema,
  updateDashboardSchema,
  updateWidgetSchema
} from "./analytics.schema";
import { analyticsService } from "./analytics.service";

export async function analyticsRouter(server: FastifyInstance) {
  server.get("/api/v1/analytics/public/:shareToken", async (request, reply) => {
    try {
      return reply.send(
        await analyticsService.getPublicDashboard(
          String((request.params as { shareToken: string }).shareToken)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load public dashboard.";
      return reply.code(message === "Dashboard not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/analytics/dashboards", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await analyticsService.listDashboards(request.session!));
  });

  server.get("/api/v1/analytics/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await analyticsService.getSummary(request.session!));
  });

  server.get("/api/v1/analytics/action-board", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await analyticsService.getActionBoard(request.session!));
  });

  server.get("/api/v1/analytics/semantic-layer", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await analyticsService.getSemanticLayer(request.session!));
  });

  server.get("/api/v1/analytics/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportAnalyticsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid analytics export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await analyticsService.exportData(request.session!, parsed.data));
  });

  server.get("/api/v1/analytics/dashboards/:id/embed", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await analyticsService.getEmbedManifest(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load embed manifest.";
      return reply
        .code(message === "Dashboard not found." ? 404 : 409)
        .send({ message });
    }
  });

  server.post("/api/v1/analytics/dashboards", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createDashboardSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid dashboard payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.code(201).send(await analyticsService.createDashboard(request.session!, parsed.data));
  });

  server.patch("/api/v1/analytics/dashboards/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateDashboardSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid dashboard update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await analyticsService.updateDashboard(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update dashboard.";
      return reply.code(message === "Dashboard not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/analytics/widgets", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createWidgetSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid widget payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await analyticsService.createWidget(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create widget.";
      return reply.code(message === "Dashboard not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/analytics/ask", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = askAnalyticsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid analytics question.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await analyticsService.askData(request.session!, parsed.data));
  });

  server.get("/api/v1/analytics/widgets", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = listWidgetsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid widgets query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await analyticsService.listWidgets(request.session!, parsed.data.dashboardId));
  });

  server.put("/api/v1/analytics/widgets/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateWidgetSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid widget update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await analyticsService.updateWidget(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update widget.";
      return reply.code(message === "Widget not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/analytics/widgets/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await analyticsService.deleteWidget(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete widget.";
      return reply.code(message === "Widget not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/analytics/dashboards/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await analyticsService.deleteDashboard(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete dashboard.";
      return reply.code(message === "Dashboard not found." ? 404 : 409).send({ message });
    }
  });
}
