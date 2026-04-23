import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  companySettingsSchema,
  createTenantApiKeySchema,
  createTenantWebhookSchema,
  settingsExportQuerySchema,
  updateTenantWebhookStatusSchema
} from "./settings.schema";
import { settingsService } from "./settings.service";

export async function settingsRouter(server: FastifyInstance) {
  server.get("/api/v1/settings/company", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const company = await settingsService.getCompany(request.session!);
    return reply.send(company);
  });

  server.put("/api/v1/settings/company", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = companySettingsSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid company settings payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const updated = await settingsService.updateCompany(
      request.session!,
      parsed.data
    );

    return reply.send(updated);
  });

  server.get("/api/v1/settings/audit-logs", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const logs = await settingsService.getAuditLogs(request.session!);
    return reply.send({ items: logs });
  });

  server.get("/api/v1/settings/report", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await settingsService.getReport(request.session!));
  });

  server.get("/api/v1/settings/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = settingsExportQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid settings export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const content = await settingsService.exportReport(request.session!, parsed.data);
    const extension = parsed.data.format === "json" ? "json" : parsed.data.format === "csv" ? "csv" : "txt";
    const contentType =
      parsed.data.format === "json"
        ? "application/json; charset=utf-8"
        : parsed.data.format === "csv"
          ? "text/csv; charset=utf-8"
          : "text/plain; charset=utf-8";
    return reply
      .header("content-type", contentType)
      .header("content-disposition", `attachment; filename="stepup-settings-report.${extension}"`)
      .send(content);
  });

  server.get("/api/v1/settings/api-keys", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await settingsService.listApiKeys(request.session!));
  });

  server.post("/api/v1/settings/api-keys", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createTenantApiKeySchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid API key payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await settingsService.createApiKey(request.session!, parsed.data));
  });

  server.post("/api/v1/settings/api-keys/:id/revoke", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await settingsService.revokeApiKey(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to revoke API key.";
      return reply.code(message === "API key not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/settings/api-keys/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      await settingsService.deleteApiKey(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete API key.";
      return reply.code(message === "API key not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/settings/webhooks", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await settingsService.listWebhooks(request.session!));
  });

  server.post("/api/v1/settings/webhooks", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createTenantWebhookSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid webhook payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await settingsService.createWebhook(request.session!, parsed.data));
  });

  server.patch("/api/v1/settings/webhooks/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateTenantWebhookStatusSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid webhook status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await settingsService.updateWebhookStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update webhook status.";
      return reply.code(message === "Webhook not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/settings/webhooks/:id/test", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await settingsService.testWebhook(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to test webhook.";
      return reply.code(message === "Webhook not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/settings/webhooks/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      await settingsService.deleteWebhook(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete webhook.";
      return reply.code(message === "Webhook not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/settings/storage", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send({
      status: await settingsService.getStorageStatus(request.session!),
      recentAssets: await settingsService.listRecentAssets(request.session!)
    });
  });
}
