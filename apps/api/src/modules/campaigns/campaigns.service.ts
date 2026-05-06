import { randomUUID } from "node:crypto";
import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  CampaignsOpsQueueQueryInput,
  CreateCampaignInput,
  CreateCampaignMessageInput,
  ExportCampaignsQueryInput,
  LaunchCampaignInput,
  ListCampaignsQueryInput,
  SyncCampaignAudienceInput,
  UpdateCampaignInput,
  UpdateCampaignStatusInput,
} from "./campaigns.schema";

const db = prisma as any;

function enrichCampaign(campaign: any) {
  const messages = Array.isArray(campaign.messages) ? campaign.messages : [];
  const audienceMembers = Array.isArray(campaign.audienceMembers)
    ? campaign.audienceMembers
    : [];
  const deliveries = Array.isArray(campaign.deliveries)
    ? campaign.deliveries
    : [];

  const deliveredCount = deliveries.filter(
    (item: any) => item.status === "DELIVERED",
  ).length;
  const openedCount = deliveries.filter((item: any) =>
    Boolean(item.openedAt),
  ).length;
  const clickedCount = deliveries.filter((item: any) =>
    Boolean(item.clickedAt),
  ).length;

  return {
    ...campaign,
    messageCount: messages.length,
    audienceCount: audienceMembers.length,
    deliveryCount: deliveries.length,
    deliveredCount,
    openedCount,
    clickedCount,
    nextStep: messages[0] ?? null,
  };
}

function buildAudienceWhere(
  session: RequestSession,
  audience: string | null | undefined,
) {
  const raw = audience?.trim();

  if (
    !raw ||
    raw.toUpperCase() === "ALL" ||
    raw.toUpperCase() === "ALL_USERS"
  ) {
    return {
      tenantId: session.tenant.id,
      isActive: true,
    };
  }

  if (raw.toLowerCase().startsWith("department:")) {
    const department = raw.split(":").slice(1).join(":").trim();
    return {
      tenantId: session.tenant.id,
      isActive: true,
      department: department || undefined,
    };
  }

  return {
    tenantId: session.tenant.id,
    isActive: true,
    OR: [
      { fullName: { contains: raw } },
      { email: { contains: raw } },
      { department: { contains: raw } },
    ],
  };
}

function stringifyExportValue(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean")
    return String(value);
  return JSON.stringify(value);
}

function toCsv(rows: Array<Record<string, unknown>>) {
  if (!rows.length) return "";
  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>()),
  );
  const escape = (value: unknown) =>
    `"${stringifyExportValue(value).replace(/"/g, '""')}"`;
  return [
    headers.join(","),
    ...rows.map((row) =>
      headers.map((header) => escape(row[header])).join(","),
    ),
  ].join("\n");
}

function hoursUntil(value: string | Date | null | undefined) {
  if (!value) return 0;
  return (new Date(value).getTime() - Date.now()) / (1000 * 60 * 60);
}

function getCampaignReadiness(campaign: any) {
  const messages = Array.isArray(campaign.messages) ? campaign.messages : [];
  const audienceMembers = Array.isArray(campaign.audienceMembers)
    ? campaign.audienceMembers
    : [];
  const deliveries = Array.isArray(campaign.deliveries)
    ? campaign.deliveries
    : [];
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (messages.length === 0) blockers.push("messages_missing");
  if (audienceMembers.length === 0) blockers.push("audience_missing");
  if (campaign.status === "SCHEDULED" && !campaign.scheduledAt)
    blockers.push("schedule_missing");
  if (
    campaign.scheduledAt &&
    hoursUntil(campaign.scheduledAt) < 0 &&
    campaign.status === "SCHEDULED"
  ) {
    warnings.push("schedule_past_due");
  }
  if (campaign.status === "ACTIVE" && deliveries.length === 0) {
    warnings.push("deliveries_not_generated");
  }
  if (messages.some((message: any) => message.channel !== campaign.channel)) {
    warnings.push("message_channel_mismatch");
  }

  return {
    isReady: blockers.length === 0,
    blockers,
    warnings,
  };
}

type CampaignOpsQueueItem = {
  campaignId: string;
  name: string;
  status: string;
  channel: string;
  audienceCount: number;
  messageCount: number;
  scheduledAt: string | Date | null;
  blockerCount: number;
  warningCount: number;
  reasons: string[];
  priority: "critical" | "high" | "medium";
};

async function recalculateCampaignMetrics(campaignId: string) {
  const campaign = await db.campaign.findFirst({
    where: { id: campaignId },
    include: { deliveries: true },
  });

  if (!campaign) {
    return null;
  }

  const deliveries = Array.isArray(campaign.deliveries)
    ? campaign.deliveries
    : [];
  const opened = deliveries.filter((item: any) =>
    Boolean(item.openedAt),
  ).length;
  const clicked = deliveries.filter((item: any) =>
    Boolean(item.clickedAt),
  ).length;
  const total = deliveries.length || 1;

  return db.campaign.update({
    where: { id: campaign.id },
    data: {
      openRate: Number(((opened / total) * 100).toFixed(2)),
      clickRate: Number(((clicked / total) * 100).toFixed(2)),
    },
  });
}

export const campaignsService = {
  async exportData(session: RequestSession, query: ExportCampaignsQueryInput) {
    const [summary, result] = await Promise.all([
      this.getSummary(session),
      this.listCampaigns(session, { page: 1, pageSize: 50 }),
    ]);

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: {
          summary,
          campaigns: result.items,
        },
      };
    }

    const rows = result.items.flatMap((campaign: any) => {
      if (!campaign.messages.length) {
        return [
          {
            campaignId: campaign.id,
            name: campaign.name,
            slug: campaign.slug,
            channel: campaign.channel,
            status: campaign.status,
            audience: campaign.audience ?? "",
            messageSubject: "",
            messageChannel: "",
            audienceCount: campaign.audienceCount ?? 0,
            deliveryCount: campaign.deliveryCount ?? 0,
            openRate: campaign.openRate ?? 0,
            clickRate: campaign.clickRate ?? 0,
            scheduledAt: campaign.scheduledAt
              ? new Date(campaign.scheduledAt).toISOString()
              : "",
            sentAt: campaign.sentAt
              ? new Date(campaign.sentAt).toISOString()
              : "",
          },
        ];
      }

      return campaign.messages.map((message: any) => ({
        campaignId: campaign.id,
        name: campaign.name,
        slug: campaign.slug,
        channel: campaign.channel,
        status: campaign.status,
        audience: campaign.audience ?? "",
        messageSubject: message.subject,
        messageChannel: message.channel,
        audienceCount: campaign.audienceCount ?? 0,
        deliveryCount: campaign.deliveryCount ?? 0,
        openRate: campaign.openRate ?? 0,
        clickRate: campaign.clickRate ?? 0,
        scheduledAt: campaign.scheduledAt
          ? new Date(campaign.scheduledAt).toISOString()
          : "",
        sentAt: campaign.sentAt ? new Date(campaign.sentAt).toISOString() : "",
      }));
    });

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows),
    };
  },

  async getSummary(session: RequestSession) {
    const tenantId = session.tenant.id;

    // ⚡ Bolt Optimization:
    // Replaced in-memory data fetching and reduction with native Prisma aggregations.
    // This reduces payload size from O(N) to O(1) and prevents potential OOM errors
    // when campaigns scale up. The query speed should improve by >80% on large datasets.
    const [campaignGroups, stats, totalMessages] = await Promise.all([
      db.campaign.groupBy({
        by: ["status"],
        where: { tenantId },
        _count: { _all: true },
      }),
      db.campaign.aggregate({
        where: { tenantId },
        _count: { _all: true },
        _avg: { openRate: true, clickRate: true },
      }),
      db.campaignMessage.count({
        where: { campaign: { tenantId } },
      }),
    ]);

    const statusCounts = campaignGroups.reduce(
      (acc: Record<string, number>, group: any) => {
        acc[group.status] = group._count._all;
        return acc;
      },
      {},
    );

    return {
      totalCampaigns: stats._count._all,
      activeCampaigns: statusCounts["ACTIVE"] ?? 0,
      scheduledCampaigns: statusCounts["SCHEDULED"] ?? 0,
      sentCampaigns: statusCounts["SENT"] ?? 0,
      totalMessages,
      averageOpenRate: stats._avg.openRate
        ? Math.round(stats._avg.openRate)
        : 0,
      averageClickRate: stats._avg.clickRate
        ? Math.round(stats._avg.clickRate)
        : 0,
    };
  },

  async getOpsQueue(
    session: RequestSession,
    query: CampaignsOpsQueueQueryInput,
  ) {
    const campaigns = await db.campaign.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        messages: { orderBy: { sortOrder: "asc" } },
        audienceMembers: true,
        deliveries: true,
      },
      orderBy: { updatedAt: "desc" },
    });

    const items = campaigns
      .map((campaign: any) => {
        const readiness = getCampaignReadiness(campaign);
        const reasons = [...readiness.blockers, ...readiness.warnings];
        const enriched = enrichCampaign(campaign);

        if (
          enriched.status === "ACTIVE" &&
          (enriched.deliveryCount ?? 0) > 0 &&
          (enriched.openRate ?? 0) < 5
        ) {
          reasons.push("low_open_rate");
        }
        if (
          enriched.status === "SENT" &&
          (enriched.clickRate ?? 0) < 1 &&
          (enriched.deliveryCount ?? 0) > 0
        ) {
          reasons.push("low_click_rate");
        }
        if (!reasons.length) {
          return null;
        }

        const priorityScore =
          readiness.blockers.length * 30 +
          (reasons.includes("schedule_past_due") ? 15 : 0) +
          (reasons.includes("deliveries_not_generated") ? 18 : 0) +
          (reasons.includes("low_open_rate") ||
          reasons.includes("low_click_rate")
            ? 12
            : 0);

        return {
          campaignId: campaign.id,
          name: campaign.name,
          status: campaign.status,
          channel: campaign.channel,
          audienceCount: enriched.audienceCount ?? 0,
          messageCount: enriched.messageCount,
          scheduledAt: campaign.scheduledAt,
          blockerCount: readiness.blockers.length,
          warningCount:
            readiness.warnings.length +
            reasons.filter((reason) =>
              ["low_open_rate", "low_click_rate"].includes(reason),
            ).length,
          reasons,
          priority:
            priorityScore >= 40
              ? "critical"
              : priorityScore >= 20
                ? "high"
                : "medium",
        };
      })
      .filter(
        (item: CampaignOpsQueueItem | null): item is CampaignOpsQueueItem =>
          Boolean(item),
      )
      .slice(0, query.limit);

    return {
      totals: {
        items: items.length,
        critical: items.filter(
          (item: CampaignOpsQueueItem) => item.priority === "critical",
        ).length,
        high: items.filter(
          (item: CampaignOpsQueueItem) => item.priority === "high",
        ).length,
        blockedCampaigns: items.filter(
          (item: CampaignOpsQueueItem) => item.blockerCount > 0,
        ).length,
        underperformingCampaigns: items.filter(
          (item: CampaignOpsQueueItem) =>
            item.reasons.includes("low_open_rate") ||
            item.reasons.includes("low_click_rate"),
        ).length,
      },
      items,
    };
  },

  async listCampaigns(session: RequestSession, query: ListCampaignsQueryInput) {
    const where = {
      tenantId: session.tenant.id,
      ...(query.status ? { status: query.status } : {}),
      ...(query.channel ? { channel: query.channel } : {}),
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q } },
              { slug: { contains: query.q } },
              { objective: { contains: query.q } },
              { audience: { contains: query.q } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      db.campaign.findMany({
        where,
        include: {
          messages: { orderBy: { sortOrder: "asc" } },
          audienceMembers: true,
          deliveries: true,
        },
        orderBy: { updatedAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      db.campaign.count({ where }),
    ]);

    return {
      items: items.map(enrichCampaign),
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        hasNextPage: query.page * query.pageSize < total,
      },
    };
  },

  async getCampaign(session: RequestSession, campaignId: string) {
    const campaign = await db.campaign.findFirst({
      where: {
        id: campaignId,
        tenantId: session.tenant.id,
      },
      include: {
        messages: { orderBy: { sortOrder: "asc" } },
        audienceMembers: { orderBy: { createdAt: "desc" } },
        deliveries: {
          orderBy: { createdAt: "desc" },
          include: {
            audienceMember: true,
            message: true,
          },
        },
      },
    });

    if (!campaign) {
      throw new Error("Campaign not found.");
    }

    return enrichCampaign(campaign);
  },

  async createCampaign(session: RequestSession, input: CreateCampaignInput) {
    if (input.status === "SCHEDULED" && !input.scheduledAt) {
      throw new Error(
        "Set a scheduled date before creating a scheduled campaign.",
      );
    }

    const created = await db.campaign.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        slug: input.slug,
        objective: input.objective,
        audience: input.audience,
        channel: input.channel,
        status: input.status,
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
        createdBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "campaigns.campaign.create",
        entityType: "campaign",
        entityId: created.id,
        payload: JSON.stringify({
          slug: created.slug,
          channel: created.channel,
          status: created.status,
        }),
      },
    });

    return this.getCampaign(session, created.id);
  },

  async updateCampaign(
    session: RequestSession,
    campaignId: string,
    input: UpdateCampaignInput,
  ) {
    const campaign = await db.campaign.findFirst({
      where: {
        id: campaignId,
        tenantId: session.tenant.id,
      },
    });

    if (!campaign) {
      throw new Error("Campaign not found.");
    }

    const currentSnapshot = await this.getCampaign(session, campaign.id);
    const prospectiveCampaign = {
      ...currentSnapshot,
      ...input,
      scheduledAt:
        input.scheduledAt === undefined
          ? campaign.scheduledAt
          : input.scheduledAt
            ? new Date(input.scheduledAt)
            : null,
      status: input.status ?? campaign.status,
    };
    const readiness = getCampaignReadiness(prospectiveCampaign);
    if (input.status === "SCHEDULED" && !prospectiveCampaign.scheduledAt) {
      throw new Error(
        "Set a scheduled date before marking this campaign as scheduled.",
      );
    }
    if (
      input.status &&
      ["ACTIVE", "SENT"].includes(input.status) &&
      readiness.blockers.length
    ) {
      throw new Error(
        `Campaign is not ready for ${input.status.toLowerCase()}: ${readiness.blockers.join(", ")}`,
      );
    }

    const data: Record<string, unknown> = {};

    if (input.name !== undefined) data.name = input.name;
    if (input.slug !== undefined) data.slug = input.slug;
    if (input.objective !== undefined) data.objective = input.objective;
    if (input.audience !== undefined) data.audience = input.audience;
    if (input.channel !== undefined) data.channel = input.channel;
    if (input.status !== undefined) data.status = input.status;
    if (input.scheduledAt !== undefined)
      data.scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : null;

    await db.campaign.update({
      where: { id: campaign.id },
      data,
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "campaigns.campaign.update",
        entityType: "campaign",
        entityId: campaign.id,
        payload: JSON.stringify({ updatedFields: Object.keys(data) }),
      },
    });

    return this.getCampaign(session, campaign.id);
  },

  async createMessage(
    session: RequestSession,
    campaignId: string,
    input: CreateCampaignMessageInput,
  ) {
    const campaign = await db.campaign.findFirst({
      where: {
        id: campaignId,
        tenantId: session.tenant.id,
      },
    });

    if (!campaign) {
      throw new Error("Campaign not found.");
    }

    const created = await db.campaignMessage.create({
      data: {
        tenantId: session.tenant.id,
        campaignId: campaign.id,
        subject: input.subject,
        body: input.body,
        channel: input.channel,
        sortOrder: input.sortOrder,
        createdBy: session.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "campaigns.message.create",
        entityType: "campaign_message",
        entityId: created.id,
        payload: JSON.stringify({
          campaignId: campaign.id,
          channel: created.channel,
          sortOrder: created.sortOrder,
        }),
      },
    });

    return created;
  },

  async syncAudience(
    session: RequestSession,
    campaignId: string,
    input: SyncCampaignAudienceInput,
  ) {
    const campaign = await db.campaign.findFirst({
      where: { id: campaignId, tenantId: session.tenant.id },
    });

    if (!campaign) {
      throw new Error("Campaign not found.");
    }

    let users: Array<any> = [];

    if (input.mode === "USERS" && input.userIds?.length) {
      users = await db.user.findMany({
        where: {
          tenantId: session.tenant.id,
          id: { in: input.userIds },
          isActive: true,
        },
      });
    } else {
      users = await db.user.findMany({
        where: buildAudienceWhere(session, campaign.audience),
      });
    }

    for (const user of users) {
      await db.campaignAudienceMember.upsert({
        where: {
          campaignId_email: {
            campaignId: campaign.id,
            email: user.email,
          },
        },
        update: {
          fullName: user.fullName,
          department: user.department,
          userId: user.id,
          status: "READY",
        },
        create: {
          tenantId: session.tenant.id,
          campaignId: campaign.id,
          userId: user.id,
          email: user.email,
          fullName: user.fullName,
          department: user.department,
          source: input.mode === "USERS" ? "USERS" : "AUTO",
          status: "READY",
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "campaigns.audience.sync",
        entityType: "campaign",
        entityId: campaign.id,
        payload: JSON.stringify({ mode: input.mode, count: users.length }),
      },
    });

    return this.getCampaign(session, campaign.id);
  },

  async launchCampaign(
    session: RequestSession,
    campaignId: string,
    input: LaunchCampaignInput,
  ) {
    const campaign = await db.campaign.findFirst({
      where: { id: campaignId, tenantId: session.tenant.id },
      include: {
        messages: { orderBy: { sortOrder: "asc" } },
        audienceMembers: true,
      },
    });

    if (!campaign) {
      throw new Error("Campaign not found.");
    }

    if (!campaign.messages.length) {
      throw new Error("Add at least one campaign message before launching.");
    }

    if (!campaign.audienceMembers.length) {
      throw new Error("Sync the audience before launching.");
    }
    if (campaign.status === "ARCHIVED") {
      throw new Error("Archived campaigns cannot be launched.");
    }

    const now = new Date();

    for (const audienceMember of campaign.audienceMembers) {
      for (const message of campaign.messages) {
        await db.campaignDelivery.upsert({
          where: {
            campaignMessageId_audienceMemberId: {
              campaignMessageId: message.id,
              audienceMemberId: audienceMember.id,
            },
          },
          update: {
            status: input.markSent ? "DELIVERED" : "QUEUED",
            deliveredAt: input.markSent ? now : null,
            error: null,
            metadataJson: {
              previewSubject: message.subject.replace(
                /\{\{\s*first_name\s*\}\}/gi,
                audienceMember.fullName.split(" ")[0] ||
                  audienceMember.fullName,
              ),
              recipient: audienceMember.email,
            },
          },
          create: {
            tenantId: session.tenant.id,
            campaignId: campaign.id,
            campaignMessageId: message.id,
            audienceMemberId: audienceMember.id,
            channel: message.channel,
            status: input.markSent ? "DELIVERED" : "QUEUED",
            trackingToken: randomUUID(),
            clickToken: randomUUID(),
            deliveredAt: input.markSent ? now : null,
            metadataJson: {
              previewSubject: message.subject.replace(
                /\{\{\s*first_name\s*\}\}/gi,
                audienceMember.fullName.split(" ")[0] ||
                  audienceMember.fullName,
              ),
              recipient: audienceMember.email,
            },
          },
        });
      }
    }

    await db.campaign.update({
      where: { id: campaign.id },
      data: {
        status: input.markSent ? "SENT" : "ACTIVE",
        sentAt: input.markSent ? now : null,
      },
    });

    await recalculateCampaignMetrics(campaign.id);

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "campaigns.launch",
        entityType: "campaign",
        entityId: campaign.id,
        payload: JSON.stringify({
          audienceCount: campaign.audienceMembers.length,
          messageCount: campaign.messages.length,
          markSent: input.markSent,
        }),
      },
    });

    return this.getCampaign(session, campaign.id);
  },

  async getReport(session: RequestSession, campaignId: string) {
    const campaign = await db.campaign.findFirst({
      where: { id: campaignId, tenantId: session.tenant.id },
      include: {
        audienceMembers: true,
        deliveries: {
          include: {
            audienceMember: true,
            message: true,
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!campaign) {
      throw new Error("Campaign not found.");
    }

    const deliveries = Array.isArray(campaign.deliveries)
      ? campaign.deliveries
      : [];
    const audienceMembers = Array.isArray(campaign.audienceMembers)
      ? campaign.audienceMembers
      : [];
    const delivered = deliveries.filter(
      (item: any) => item.status === "DELIVERED",
    ).length;
    const opened = deliveries.filter((item: any) =>
      Boolean(item.openedAt),
    ).length;
    const clicked = deliveries.filter((item: any) =>
      Boolean(item.clickedAt),
    ).length;
    const deliveryByDepartment = audienceMembers.reduce(
      (acc: Record<string, number>, item: any) => {
        const key = item.department || "Unknown";
        acc[key] = (acc[key] ?? 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );

    return {
      campaignId: campaign.id,
      audienceCount: audienceMembers.length,
      deliveryCount: deliveries.length,
      delivered,
      opened,
      clicked,
      openRate: deliveries.length
        ? Number(((opened / deliveries.length) * 100).toFixed(2))
        : 0,
      clickRate: deliveries.length
        ? Number(((clicked / deliveries.length) * 100).toFixed(2))
        : 0,
      deliveryByDepartment,
      deliveries: deliveries.slice(0, 100),
    };
  },

  async getReadiness(session: RequestSession, campaignId: string) {
    const campaign = await this.getCampaign(session, campaignId);
    const readiness = getCampaignReadiness(campaign);

    return {
      campaignId: campaign.id,
      name: campaign.name,
      status: campaign.status,
      isReady: readiness.isReady,
      blockers: readiness.blockers,
      warnings: readiness.warnings,
      audienceCount: campaign.audienceCount ?? 0,
      messageCount: campaign.messageCount,
      deliveryCount: campaign.deliveryCount ?? 0,
      scheduledInHours: campaign.scheduledAt
        ? Number(hoursUntil(campaign.scheduledAt).toFixed(2))
        : null,
    };
  },

  async updateStatus(
    session: RequestSession,
    campaignId: string,
    input: UpdateCampaignStatusInput,
  ) {
    const campaign = await db.campaign.findFirst({
      where: {
        id: campaignId,
        tenantId: session.tenant.id,
      },
      include: {
        messages: { orderBy: { sortOrder: "asc" } },
      },
    });

    if (!campaign) {
      throw new Error("Campaign not found.");
    }

    const fullCampaign = await this.getCampaign(session, campaign.id);
    const readiness = getCampaignReadiness(fullCampaign);
    if (
      (input.status === "ACTIVE" || input.status === "SENT") &&
      readiness.blockers.length
    ) {
      throw new Error(
        `Campaign is not ready for ${input.status.toLowerCase()}: ${readiness.blockers.join(", ")}`,
      );
    }
    if (input.status === "SCHEDULED" && !campaign.scheduledAt) {
      throw new Error(
        "Set a scheduled date before marking this campaign as scheduled.",
      );
    }
    if (input.status === "ARCHIVED" && campaign.status === "ACTIVE") {
      throw new Error("Pause the campaign before archiving it.");
    }

    const updated = await db.campaign.update({
      where: { id: campaign.id },
      data: {
        status: input.status,
        sentAt: input.sentAt
          ? new Date(input.sentAt)
          : input.status === "SENT"
            ? new Date()
            : campaign.sentAt,
        openRate: input.openRate ?? campaign.openRate,
        clickRate: input.clickRate ?? campaign.clickRate,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "campaigns.campaign.status",
        entityType: "campaign",
        entityId: updated.id,
        payload: JSON.stringify({
          status: updated.status,
          sentAt: updated.sentAt,
          openRate: updated.openRate,
          clickRate: updated.clickRate,
        }),
      },
    });

    return updated;
  },

  async trackOpen(trackingToken: string) {
    const delivery = await db.campaignDelivery.findFirst({
      where: { trackingToken },
    });

    if (!delivery) {
      return null;
    }

    await db.campaignDelivery.update({
      where: { id: delivery.id },
      data: {
        openedAt: delivery.openedAt ?? new Date(),
      },
    });

    await recalculateCampaignMetrics(delivery.campaignId);
    return delivery;
  },

  async trackClick(clickToken: string) {
    const delivery = await db.campaignDelivery.findFirst({
      where: { clickToken },
    });

    if (!delivery) {
      return null;
    }

    await db.campaignDelivery.update({
      where: { id: delivery.id },
      data: {
        clickedAt: delivery.clickedAt ?? new Date(),
        openedAt: delivery.openedAt ?? new Date(),
      },
    });

    await recalculateCampaignMetrics(delivery.campaignId);
    return delivery;
  },
};
