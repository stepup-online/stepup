import { UserRole } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { requireRole, requireSession } from "../../plugins/auth";
import {
  createStudioAppSchema,
  createStudioDataSourceSchema,
  createStudioScreenSchema,
  duplicateStudioAppSchema,
  exportStudioQuerySchema,
  reorderScreensSchema,
  studioAnalyticsSchema,
  updateStudioAppSchema,
  updateStudioAppStatusSchema
} from "./studio.schema";
import { studioService } from "./studio.service";

export async function studioRouter(server: FastifyInstance) {
  server.get("/api/v1/studio/apps", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const query = request.query as { status?: string };
    return reply.send(await studioService.listApps(request.session!, { status: query.status }));
  });
  server.get("/api/v1/studio/apps/report", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const query = request.query as { status?: string };
    return reply.send(await studioService.getReport(request.session!, { status: query.status }));
  });
  server.get("/api/v1/studio/apps/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportStudioQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid studio export query.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await studioService.exportData(request.session!, parsed.data));
  });
  server.get("/api/v1/studio/apps/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const query = request.query as { status?: string };
    return reply.send(await studioService.getOpsQueue(request.session!, { status: query.status }));
  });
  server.get("/api/v1/studio/apps/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await studioService.getReadiness(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load studio readiness.";
      return reply.code(message === "Studio app not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/studio/apps", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = createStudioAppSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid studio app payload.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.code(201).send(await studioService.createApp(request.session!, parsed.data));
  });

  server.put("/api/v1/studio/apps/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = updateStudioAppStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid studio app update.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await studioService.updateStatus(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update studio app.";
      return reply.code(message === "Studio app not found." ? 404 : 409).send({ message });
    }
  });

  server.patch("/api/v1/studio/apps/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = updateStudioAppSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid studio app details.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await studioService.updateApp(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update studio app.";
      return reply.code(message === "Studio app not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/studio/apps/:id/screens", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = createStudioScreenSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid studio screen payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await studioService.addScreen(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to add studio screen.";
      return reply.code(message === "Studio app not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/studio/apps/:id/duplicate", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = duplicateStudioAppSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid studio duplicate payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(
        await studioService.duplicateApp(request.session!, String((request.params as { id: string }).id), parsed.data)
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate studio app.";
      return reply.code(message === "Studio app not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/studio/apps/:id/screens/:key", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    try {
      return reply.send(
        await studioService.removeScreen(
          request.session!,
          String((request.params as { id: string; key: string }).id),
          String((request.params as { id: string; key: string }).key)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to remove studio screen.";
      return reply.code(message === "Studio app not found." || message === "Studio screen not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/studio/apps/:id/data-sources", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = createStudioDataSourceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid studio data source payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await studioService.addDataSource(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to add studio data source.";
      return reply.code(message === "Studio app not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/studio/apps/:id/data-sources/:key", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    try {
      return reply.send(
        await studioService.removeDataSource(
          request.session!,
          String((request.params as { id: string; key: string }).id),
          String((request.params as { id: string; key: string }).key)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to remove studio data source.";
      return reply.code(message === "Studio app not found." || message === "Studio data source not found." ? 404 : 409).send({ message });
    }
  });

  server.patch("/api/v1/studio/apps/:id/screens/reorder", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = reorderScreensSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid reorder payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(
        await studioService.reorderScreens(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to reorder screens.";
      return reply.code(message === "Studio app not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/studio/apps/:id/analytics", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = studioAnalyticsSchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid analytics query.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(
        await studioService.getAnalytics(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to get analytics.";
      return reply.code(message === "Studio app not found." ? 404 : 409).send({ message });
    }
  });
}
