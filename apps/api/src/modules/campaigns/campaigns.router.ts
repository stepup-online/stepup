import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createCampaignMessageSchema,
  createCampaignSchema,
  campaignsOpsQueueQuerySchema,
  exportCampaignsQuerySchema,
  launchCampaignSchema,
  listCampaignsQuerySchema,
  syncCampaignAudienceSchema,
  updateCampaignSchema,
  updateCampaignStatusSchema
} from "./campaigns.schema";
import { campaignsService } from "./campaigns.service";

export async function campaignsRouter(server: FastifyInstance) {
  server.get("/api/v1/campaigns/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportCampaignsQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid campaigns export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await campaignsService.exportData(request.session!, parsed.data));
  });

  server.get("/api/v1/campaigns/track/open/:token", async (request, reply) => {
    await campaignsService.trackOpen(String((request.params as { token: string }).token));
    return reply
      .type("image/gif")
      .send(Buffer.from("R0lGODlhAQABAPAAAP///wAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==", "base64"));
  });

  server.get("/api/v1/campaigns/track/click/:token", async (request, reply) => {
    const tracked = await campaignsService.trackClick(String((request.params as { token: string }).token));
    const target = String((request.query as { url?: string }).url ?? "").trim();
    if (target) {
      return reply.redirect(target);
    }
    return reply.send({ tracked: Boolean(tracked) });
  });

  server.get("/api/v1/campaigns/summary", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await campaignsService.getSummary(request.session!));
  });

  server.get("/api/v1/campaigns/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = campaignsOpsQueueQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid campaigns ops queue query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await campaignsService.getOpsQueue(request.session!, parsed.data));
  });

  server.get("/api/v1/campaigns", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = listCampaignsQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid campaigns query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await campaignsService.listCampaigns(request.session!, parsed.data));
  });

  server.get("/api/v1/campaigns/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await campaignsService.getCampaign(request.session!, String((request.params as { id: string }).id))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load campaign.";
      return reply.code(message === "Campaign not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/campaigns", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createCampaignSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid campaign payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await campaignsService.createCampaign(request.session!, parsed.data));
  });

  server.patch("/api/v1/campaigns/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateCampaignSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid campaign update.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await campaignsService.updateCampaign(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update campaign.";
      return reply.code(message === "Campaign not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/campaigns/:id/messages", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createCampaignMessageSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid campaign message payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await campaignsService.createMessage(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create campaign message.";
      return reply.code(message === "Campaign not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/campaigns/:id/audience/sync", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = syncCampaignAudienceSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid campaign audience sync payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await campaignsService.syncAudience(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to sync audience.";
      return reply.code(message === "Campaign not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/campaigns/:id/launch", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = launchCampaignSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid campaign launch payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await campaignsService.launchCampaign(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to launch campaign.";
      const code =
        message === "Campaign not found."
          ? 404
          : 409;
      return reply.code(code).send({ message });
    }
  });

  server.get("/api/v1/campaigns/:id/report", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await campaignsService.getReport(request.session!, String((request.params as { id: string }).id))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load campaign report.";
      return reply.code(message === "Campaign not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/campaigns/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await campaignsService.getReadiness(request.session!, String((request.params as { id: string }).id))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load campaign readiness.";
      return reply.code(message === "Campaign not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/campaigns/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateCampaignStatusSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid campaign status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await campaignsService.updateStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update campaign status.";
      return reply.code(message === "Campaign not found." ? 404 : 409).send({ message });
    }
  });
}
