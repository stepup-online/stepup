import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  campaignDeliveryQuerySchema,
  createSmsWhatsAppCampaignSchema,
  createSmsWhatsAppTemplateSchema,
  listSmsWhatsAppCampaignsQuerySchema,
  sendCampaignSchema,
  updateSmsWhatsAppCampaignSchema,
  updateSmsWhatsAppCampaignStatusSchema,
  updateSmsWhatsAppTemplateSchema
} from "./sms-whatsapp.schema";
import { smsWhatsAppService } from "./sms-whatsapp.service";

export async function smsWhatsAppRouter(server: FastifyInstance) {
  server.get("/api/v1/sms-whatsapp/summary", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await smsWhatsAppService.getSummary(request.session!));
  });

  server.get("/api/v1/sms-whatsapp/campaigns", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = listSmsWhatsAppCampaignsQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid SMS/WhatsApp campaign query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await smsWhatsAppService.listCampaigns(request.session!, parsed.data));
  });

  server.post("/api/v1/sms-whatsapp/campaigns", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createSmsWhatsAppCampaignSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid SMS/WhatsApp campaign payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await smsWhatsAppService.createCampaign(request.session!, parsed.data));
  });

  server.patch("/api/v1/sms-whatsapp/campaigns/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateSmsWhatsAppCampaignSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid SMS/WhatsApp campaign update.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await smsWhatsAppService.updateCampaign(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update SMS/WhatsApp campaign.";
      return reply.code(message === "SMS/WhatsApp campaign not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/sms-whatsapp/campaigns/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateSmsWhatsAppCampaignStatusSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid SMS/WhatsApp campaign status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await smsWhatsAppService.updateStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update SMS/WhatsApp campaign status.";
      return reply.code(message === "SMS/WhatsApp campaign not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/sms-whatsapp/templates", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await smsWhatsAppService.listTemplates(request.session!));
  });

  server.post("/api/v1/sms-whatsapp/templates", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createSmsWhatsAppTemplateSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid SMS/WhatsApp template payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await smsWhatsAppService.createTemplate(request.session!, parsed.data));
  });

  server.patch("/api/v1/sms-whatsapp/templates/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateSmsWhatsAppTemplateSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid SMS/WhatsApp template update.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await smsWhatsAppService.updateTemplate(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update SMS/WhatsApp template.";
      return reply.code(message === "SMS/WhatsApp template not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/sms-whatsapp/templates/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await smsWhatsAppService.deleteTemplate(request.session!, String((request.params as { id: string }).id))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete SMS/WhatsApp template.";
      return reply.code(message === "SMS/WhatsApp template not found." ? 404 : 409).send({ message });
    }
  });
}
