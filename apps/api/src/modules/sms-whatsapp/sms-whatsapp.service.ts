import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateSmsWhatsAppCampaignInput,
  ListSmsWhatsAppCampaignsQueryInput,
  UpdateSmsWhatsAppCampaignInput,
  UpdateSmsWhatsAppCampaignStatusInput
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
    const aggregate = await db.smsWhatsAppCampaign.aggregate({
      where: { tenantId: session.tenant.id },
      _count: { _all: true },
      _sum: { deliveredCount: true, failedCount: true }
    });

    const channelCounts = await db.smsWhatsAppCampaign.groupBy({
      by: ['channel'],
      where: { tenantId: session.tenant.id },
      _count: { _all: true }
    });

    const statusCounts = await db.smsWhatsAppCampaign.groupBy({
      by: ['status'],
      where: { tenantId: session.tenant.id },
      _count: { _all: true }
    });

    return {
      totalCampaigns: aggregate._count._all,
      smsCampaigns: channelCounts.find((c: any) => c.channel === "SMS")?._count._all ?? 0,
      whatsappCampaigns: channelCounts.find((c: any) => c.channel === "WHATSAPP")?._count._all ?? 0,
      activeCampaigns: statusCounts.find((s: any) => s.status === "ACTIVE")?._count._all ?? 0,
      sentCampaigns: statusCounts.find((s: any) => s.status === "SENT")?._count._all ?? 0,
      deliveredCount: aggregate._sum.deliveredCount ?? 0,
      failedCount: aggregate._sum.failedCount ?? 0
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
  }
};
