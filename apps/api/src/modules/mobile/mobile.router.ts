import type { FastifyInstance } from "fastify";
import { requirePermission, requireSession } from "../../plugins/auth";
import {
  mobileBatchSchema,
  mobileDeeplinkSchema,
  mobileExportQuerySchema,
  mobileHeartbeatSchema,
  mobileRuntimeConfigSchema,
  registerMobileDeviceSchema,
  updateMobileDeviceStatusSchema,
  updateMobileNotificationStatusSchema,
  mobileTelemetrySchema,
  mobileCrashReportSchema
} from "./mobile.schema";
import { mobileService } from "./mobile.service";

export async function mobileRouter(server: FastifyInstance) {
  server.get("/api/v1/mobile/overview", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await mobileService.getOverview(request.session!));
  });

  server.get("/api/v1/mobile/overview/report", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await mobileService.getReport(request.session!));
  });

  server.get("/api/v1/mobile/overview/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = mobileExportQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid mobile export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const content = await mobileService.exportOverview(request.session!, parsed.data);
    const extension = parsed.data.format === "json" ? "json" : parsed.data.format === "csv" ? "csv" : "txt";
    const contentType =
      parsed.data.format === "json"
        ? "application/json; charset=utf-8"
        : parsed.data.format === "csv"
          ? "text/csv; charset=utf-8"
          : "text/plain; charset=utf-8";
    return reply
      .header("content-type", contentType)
        .header("content-disposition", `attachment; filename="stepup-mobile-overview.${extension}"`)
        .send(content);
  });

  server.get("/api/v1/mobile/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await mobileService.getOpsQueue(request.session!));
  });

  server.get("/api/v1/mobile/devices/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await mobileService.getDeviceReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load mobile device readiness.";
      return reply.code(message === "Mobile device not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/mobile/devices", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = registerMobileDeviceSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid mobile device payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await mobileService.registerDevice(request.session!, parsed.data));
  });

  server.post("/api/v1/mobile/devices/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateMobileDeviceStatusSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid mobile device status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await mobileService.updateDeviceStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update mobile device.";
      return reply.code(message === "Mobile device not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/mobile/devices/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      await mobileService.deleteDevice(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete mobile device.";
      return reply.code(message === "Mobile device not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/mobile/notifications/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateMobileNotificationStatusSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid mobile notification status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await mobileService.updateNotificationStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update mobile notification.";
      return reply.code(message === "Mobile notification not found." ? 404 : 409).send({ message });
    }
  });

  // Native app runtime APIs
  server.post("/api/v1/mobile/devices/:id/heartbeat", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    const parsed = mobileHeartbeatSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid heartbeat payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(await mobileService.heartbeat(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to record heartbeat.";
      return reply.code(message === "Mobile device not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/mobile/batch", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    const parsed = mobileBatchSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid batch payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await mobileService.batchOperations(request.session!, parsed.data));
  });

  server.get("/api/v1/mobile/runtime/config", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    const parsed = mobileRuntimeConfigSchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid runtime config query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await mobileService.getRuntimeConfig(request.session!, parsed.data));
  });

  server.post("/api/v1/mobile/runtime/sync", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    return reply.send(await mobileService.syncState(request.session!));
  });

  server.post("/api/v1/mobile/deeplink", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    const parsed = mobileDeeplinkSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid deeplink payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await mobileService.handleDeeplink(request.session!, parsed.data));
  });

  server.post("/api/v1/mobile/telemetry", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    const parsed = mobileTelemetrySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid telemetry payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await mobileService.recordTelemetry(request.session!, parsed.data));
  });

  server.post("/api/v1/mobile/crash-report", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    const parsed = mobileCrashReportSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid crash report payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await mobileService.recordCrashReport(request.session!, parsed.data));
  });
}
