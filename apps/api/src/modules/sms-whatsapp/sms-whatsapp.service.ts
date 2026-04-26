import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type { Prisma } from "@prisma/client";
import type {
  CreateSmsWhatsAppCampaignInput,
  CreateSmsWhatsAppTemplateInput,
  ListSmsWhatsAppCampaignsQueryInput,
  UpdateSmsWhatsAppCampaignInput,
  UpdateSmsWhatsAppCampaignStatusInput,
  UpdateSmsWhatsAppTemplateInput
} from "./sms-whatsapp.schema";

const db = prisma as any;

export const smsWhatsAppService = {
  async listCampaigns(session: RequestSession, input: ListSmsWhatsAppCampaignsQueryInput) {
    const q = input.q?.trim();

    return db.smsWhatsAppCampaign.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(input.status ? { status: input.status } : {}),
        ...(input.channel ? { channel: input.channel } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { slug: { contains: q, mode: "insensitive" } },
                { audience: { contains: q, mode: "insensitive" } },
                { templateName: { contains: q, mode: "insensitive" } },
                { messageBody: { contains: q, mode: "insensitive" } }
              ]
            }
          : {})
      },
      orderBy: { updatedAt: "desc" }
    });
  },

  async getSummary(session: RequestSession) {
    const campaigns = await db.smsWhatsAppCampaign.findMany({
      where: { tenantId: session.tenant.id }
    });

    return {
      totalCampaigns: campaigns.length,
      smsCampaigns: campaigns.filter((item: any) => item.channel === "SMS").length,
      whatsappCampaigns: campaigns.filter((item: any) => item.channel === "WHATSAPP").length,
      activeCampaigns: campaigns.filter((item: any) => item.status === "ACTIVE").length,
      sentCampaigns: campaigns.filter((item: any) => item.status === "SENT").length,
      deliveredCount: campaigns.reduce((sum: number, item: any) => sum + item.deliveredCount, 0),
      failedCount: campaigns.reduce((sum: number, item: any) => sum + item.failedCount, 0)
    };
  },

  async createCampaign(session: RequestSession, input: CreateSmsWhatsAppCampaignInput) {
    const created = await db.smsWhatsAppCampaign.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        slug: input.slug,
        channel: input.channel,
        audience: input.audience,
        templateName: input.templateName,
        messageBody: input.messageBody,
        status: input.status,
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
        createdBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "sms_whatsapp.campaign.create",
        entityType: "sms_whatsapp_campaign",
        entityId: created.id,
        payload: JSON.stringify({ channel: created.channel, status: created.status })
      }
    });

    return created;
  },

  async updateCampaign(session: RequestSession, campaignId: string, input: UpdateSmsWhatsAppCampaignInput) {
    const campaign = await db.smsWhatsAppCampaign.findFirst({
      where: { id: campaignId, tenantId: session.tenant.id }
    });

    if (!campaign) {
      throw new Error("SMS/WhatsApp campaign not found.");
    }

    const data: Record<string, unknown> = {};
    if (input.name !== undefined) data.name = input.name;
    if (input.slug !== undefined) data.slug = input.slug;
    if (input.channel !== undefined) data.channel = input.channel;
    if (input.audience !== undefined) data.audience = input.audience;
    if (input.templateName !== undefined) data.templateName = input.templateName;
    if (input.messageBody !== undefined) data.messageBody = input.messageBody;
    if (input.status !== undefined) data.status = input.status;
    if (input.scheduledAt !== undefined) data.scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : null;

    const updated = await db.smsWhatsAppCampaign.update({
      where: { id: campaign.id },
      data
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "sms_whatsapp.campaign.update",
        entityType: "sms_whatsapp_campaign",
        entityId: updated.id,
        payload: JSON.stringify({ updatedFields: Object.keys(data) })
      }
    });

    return updated;
  },

  async updateStatus(
    session: RequestSession,
    campaignId: string,
    input: UpdateSmsWhatsAppCampaignStatusInput
  ) {
    const campaign = await db.smsWhatsAppCampaign.findFirst({
      where: { id: campaignId, tenantId: session.tenant.id }
    });

    if (!campaign) {
      throw new Error("SMS/WhatsApp campaign not found.");
    }

    const updated = await db.smsWhatsAppCampaign.update({
      where: { id: campaign.id },
      data: {
        status: input.status,
        deliveredCount: input.deliveredCount ?? campaign.deliveredCount,
        failedCount: input.failedCount ?? campaign.failedCount
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "sms_whatsapp.campaign.status",
        entityType: "sms_whatsapp_campaign",
        entityId: updated.id,
        payload: JSON.stringify({
          status: updated.status,
          deliveredCount: updated.deliveredCount,
          failedCount: updated.failedCount
        })
      }
    });

    return updated;
  },

  async listTemplates(session: RequestSession) {
    return db.smsWhatsAppTemplate.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: { updatedAt: "desc" }
    });
  },

  async createTemplate(session: RequestSession, input: CreateSmsWhatsAppTemplateInput) {
    const created = await db.smsWhatsAppTemplate.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        channel: input.channel,
        body: input.body,
        variables: input.variables as Prisma.InputJsonValue,
        createdBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "sms_whatsapp.template.create",
        entityType: "sms_whatsapp_template",
        entityId: created.id,
        payload: JSON.stringify({ channel: created.channel })
      }
    });

    return created;
  },

  async updateTemplate(session: RequestSession, templateId: string, input: UpdateSmsWhatsAppTemplateInput) {
    const template = await db.smsWhatsAppTemplate.findFirst({
      where: { id: templateId, tenantId: session.tenant.id }
    });

    if (!template) {
      throw new Error("SMS/WhatsApp template not found.");
    }

    const data: Record<string, unknown> = {};
    if (input.name !== undefined) data.name = input.name;
    if (input.channel !== undefined) data.channel = input.channel;
    if (input.body !== undefined) data.body = input.body;
    if (input.variables !== undefined) data.variables = input.variables as Prisma.InputJsonValue;

    const updated = await db.smsWhatsAppTemplate.update({
      where: { id: template.id },
      data
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "sms_whatsapp.template.update",
        entityType: "sms_whatsapp_template",
        entityId: updated.id,
        payload: JSON.stringify({ updatedFields: Object.keys(data) })
      }
    });

    return updated;
  },

  async deleteTemplate(session: RequestSession, templateId: string) {
    const template = await db.smsWhatsAppTemplate.findFirst({
      where: { id: templateId, tenantId: session.tenant.id }
    });

    if (!template) {
      throw new Error("SMS/WhatsApp template not found.");
    }

    await db.smsWhatsAppTemplate.delete({
      where: { id: template.id }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "sms_whatsapp.template.delete",
        entityType: "sms_whatsapp_template",
        entityId: template.id,
        payload: "{}"
      }
    });

    return { success: true };
  }
};
