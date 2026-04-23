import { prisma } from "../../lib/prisma";
import { ensureLivekitRoom, generateLivekitToken, getLivekitRoomName } from "../../lib/livekit";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateWebinarReminderInput,
  CreateWebinarInput,
  EndWebinarSessionInput,
  ExportWebinarsQueryInput,
  JoinWebinarInput,
  ListWebinarsQueryInput,
  PublicJoinWebinarInput,
  RegisterWebinarInput,
  StartWebinarSessionInput,
  SyncWebinarAttendanceInput,
  UpdateWebinarRegistrationInput
} from "./webinar.schema";

const db = prisma as any;

function stringifyExportValue(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

function toCsv(rows: Array<Record<string, unknown>>) {
  if (!rows.length) return "";
  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>())
  );
  const escape = (value: unknown) => `"${stringifyExportValue(value).replace(/"/g, "\"\"")}"`;
  return [headers.join(","), ...rows.map((row) => headers.map((header) => escape(row[header])).join(","))].join("\n");
}

function buildWebinarSlug(title: string) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
}

function enrichWebinar(webinar: any) {
  const registrations = Array.isArray(webinar.registrations) ? webinar.registrations : [];
  const reminders = Array.isArray(webinar.reminders) ? webinar.reminders : [];
  const sessions = Array.isArray(webinar.sessions) ? webinar.sessions : [];
  const attendedRegistrations = registrations.filter(
    (item: any) => item.status === "ATTENDED" || item.status === "CHECKED_IN"
  );
  const scheduledReminders = reminders.filter((item: any) => item.status === "SCHEDULED");
  const sentReminders = reminders.filter((item: any) => item.status === "SENT");
  const nextReminder =
    scheduledReminders
      .slice()
      .sort((left: any, right: any) => new Date(left.scheduledFor).getTime() - new Date(right.scheduledFor).getTime())[0] ??
    null;

  return {
    ...webinar,
    registrationCount: registrations.length,
    attendanceRate: registrations.length ? Math.round((attendedRegistrations.length / registrations.length) * 100) : 0,
    liveSessionCount: sessions.filter((item: any) => item.status === "LIVE").length,
    seatsRemaining: Math.max(0, Number(webinar.capacity ?? 0) - registrations.length),
    scheduledReminderCount: scheduledReminders.length,
    sentReminderCount: sentReminders.length,
    nextReminderAt: nextReminder?.scheduledFor ?? null
  };
}

function getParticipantPermissions(role: string) {
  const normalizedRole = role.toUpperCase();

  if (normalizedRole === "ATTENDEE") {
    return {
      canPublish: false,
      canSubscribe: true,
      canPublishData: true
    };
  }

  return {
    canPublish: true,
    canSubscribe: true,
    canPublishData: true
  };
}

async function getTenantBySlugOrThrow(tenantSlug: string) {
  const tenant = await prisma.tenant.findFirst({
    where: {
      slug: tenantSlug
    },
    select: {
      id: true,
      slug: true,
      name: true
    }
  });

  if (!tenant) {
    throw new Error("Tenant not found.");
  }

  return tenant;
}

async function getOwnedWebinar(session: RequestSession, webinarId: string) {
  const webinar = await db.webinar.findFirst({
    where: {
      id: webinarId,
      tenantId: session.tenant.id
    },
    include: {
      reminders: {
        orderBy: { scheduledFor: "asc" }
      }
    }
  });

  if (!webinar) {
    throw new Error("Webinar not found.");
  }

  return webinar;
}

function getReminderAudienceWhere(segment: string) {
  if (segment === "NOT_CHECKED_IN") {
    return { status: { in: ["REGISTERED"] } };
  }

  if (segment === "ATTENDED") {
    return { status: "ATTENDED" };
  }

  if (segment === "NO_SHOW") {
    return { status: "NO_SHOW" };
  }

  return {
    status: { not: "CANCELLED" }
  };
}

async function countReminderAudience(tenantId: string, webinarId: string, audienceSegment: string) {
  return db.webinarRegistration.count({
    where: {
      tenantId,
      webinarId,
      ...getReminderAudienceWhere(audienceSegment)
    }
  });
}

function buildStatusBreakdown(registrations: any[]) {
  return ["REGISTERED", "CHECKED_IN", "ATTENDED", "NO_SHOW", "CANCELLED"].map((status) => ({
    status,
    count: registrations.filter((item: any) => item.status === status).length
  }));
}

function buildSourceBreakdown(registrations: any[]) {
  return Object.entries(
    registrations.reduce<Record<string, number>>((acc, registration: any) => {
      const key = registration.source || "UNKNOWN";
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {})
  )
    .map(([source, count]) => ({ source, count }))
    .sort((left, right) => right.count - left.count);
}

function buildCampaignBreakdown(registrations: any[]) {
  return Object.entries(
    registrations.reduce<Record<string, number>>((acc, registration: any) => {
      const key = registration.utmCampaign || "Direct";
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {})
  )
    .map(([campaign, count]) => ({ campaign, count }))
    .sort((left, right) => right.count - left.count)
    .slice(0, 6);
}

function buildCompanyBreakdown(registrations: any[]) {
  return Object.entries(
    registrations.reduce<Record<string, number>>((acc, registration: any) => {
      const key = registration.company || "Independent";
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {})
  )
    .map(([company, count]) => ({ company, count }))
    .sort((left, right) => right.count - left.count)
    .slice(0, 6);
}

async function getLiveWebinarSession(session: RequestSession, webinarId: string) {
  return db.webinarSession.findFirst({
    where: {
      tenantId: session.tenant.id,
      webinarId,
      status: "LIVE"
    },
    orderBy: { startedAt: "desc" }
  });
}

async function getLiveWebinarSessionForTenant(tenantId: string, webinarId: string) {
  return db.webinarSession.findFirst({
    where: {
      tenantId,
      webinarId,
      status: "LIVE"
    },
    orderBy: { startedAt: "desc" }
  });
}

async function refreshWebinarSessionTotals(tenantId: string, webinarId: string) {
  const liveSession = await getLiveWebinarSessionForTenant(tenantId, webinarId);
  if (!liveSession) {
    return null;
  }

  const [attendeeCount, registrations] = await Promise.all([
    db.webinarRegistration.count({
      where: {
        tenantId,
        webinarId,
        status: { in: ["CHECKED_IN", "ATTENDED"] }
      }
    }),
    db.webinarRegistration.findMany({
      where: {
        tenantId,
        webinarId
      },
      select: {
        watchMinutes: true
      }
    })
  ]);

  return db.webinarSession.update({
    where: { id: liveSession.id },
    data: {
      peakAttendees: Math.max(liveSession.peakAttendees ?? 0, attendeeCount),
      totalWatchMinutes: registrations.reduce((sum: number, item: { watchMinutes: number }) => sum + (item.watchMinutes ?? 0), 0)
    }
  });
}

async function createLiveWebinarSession(
  session: RequestSession,
  webinar: {
    id: string;
    slug: string;
    title: string;
    recordingEnabled: boolean;
    status: string;
  },
  input: StartWebinarSessionInput
) {
  const created = await db.webinarSession.create({
    data: {
      tenantId: session.tenant.id,
      webinarId: webinar.id,
      hostUserId: session.user.id,
      title: input.title,
      livekitRoomName: input.livekitRoomName ?? `${session.tenant.slug}-${webinar.slug}`,
      status: "LIVE",
      summary:
        input.summary ??
        `StepUp will track registrations, attendance, and on-demand performance for ${webinar.title}.`
    }
  });

  await db.webinar.update({
    where: { id: webinar.id },
    data: {
      status: "LIVE",
      aiSummary: created.summary
    }
  });

  await prisma.auditLog.create({
    data: {
      tenantId: session.tenant.id,
      actorId: session.user.id,
      action: "webinar.session.start",
      entityType: "webinar_session",
      entityId: created.id,
      payload: JSON.stringify({
        webinarId: webinar.id,
        title: created.title,
        livekitRoomName: created.livekitRoomName
      })
    }
  });

  await atmaIngestService.addCompanyKnowledge(session, {
    sourceModule: "webinar",
    sourceRef: created.id,
    title: `Webinar session started: ${created.title}`,
    content: `Webinar ${webinar.title} started in LiveKit room ${created.livekitRoomName}.`,
    tags: ["webinar", "session", "live"]
  });

  return created;
}

async function issueWebinarJoinToken(input: {
  tenantId: string;
  tenantSlug: string;
  webinar: {
    id: string;
    slug: string;
    title: string;
    capacity: number;
  };
  sessionId: string;
  identity: string;
  participantName: string;
  role: string;
}) {
  const livekitRoomName = getLivekitRoomName(input.tenantSlug, input.webinar.slug);
  await ensureLivekitRoom(livekitRoomName, input.webinar.capacity);

  return {
    livekitRoomName,
    livekit: await generateLivekitToken({
      identity: input.identity,
      name: input.participantName,
      roomName: livekitRoomName,
      metadata: JSON.stringify({
        tenantId: input.tenantId,
        webinarId: input.webinar.id,
        sessionId: input.sessionId,
        role: input.role
      }),
      ...getParticipantPermissions(input.role)
    })
  };
}

export const webinarService = {
  async getPublicWebinar(tenantSlug: string, webinarSlug: string) {
    const tenant = await getTenantBySlugOrThrow(tenantSlug);
    const webinar = await db.webinar.findFirst({
      where: {
        tenantId: tenant.id,
        slug: webinarSlug,
        isPublic: true
      },
      include: {
        registrations: {
          orderBy: { createdAt: "desc" }
        },
        reminders: {
          orderBy: { scheduledFor: "asc" }
        },
        sessions: {
          orderBy: [{ startedAt: "desc" }, { createdAt: "desc" }]
        }
      }
    });

    if (!webinar) {
      throw new Error("Webinar not found.");
    }

    return {
      tenant,
      webinar: enrichWebinar(webinar),
      latestSession:
        webinar.sessions.find((session: any) => session.status === "LIVE") ??
        webinar.sessions[0] ??
        null
    };
  },

  async listWebinars(session: RequestSession, query: ListWebinarsQueryInput) {
    const where = {
      tenantId: session.tenant.id,
      ...(query.status ? { status: query.status } : {}),
      ...(query.q
        ? {
            OR: [
              { title: { contains: query.q } },
              { slug: { contains: query.q } },
              { description: { contains: query.q } }
            ]
          }
        : {})
    };

    const [items, total] = await Promise.all([
      db.webinar.findMany({
        where,
        include: {
          registrations: {
            orderBy: { createdAt: "desc" }
          },
          reminders: {
            orderBy: { scheduledFor: "asc" }
          },
          sessions: {
            orderBy: [{ startedAt: "desc" }, { createdAt: "desc" }]
          }
        },
        orderBy: [{ scheduledStartAt: "asc" }, { createdAt: "desc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize
      }),
      db.webinar.count({ where })
    ]);

    return {
      items: items.map(enrichWebinar),
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        hasNextPage: query.page * query.pageSize < total
      }
    };
  },

  async getSummary(session: RequestSession) {
    const [webinars, registrations, sessions, reminders] = await Promise.all([
      db.webinar.findMany({
        where: { tenantId: session.tenant.id },
        include: {
          registrations: true,
          reminders: true,
          sessions: true
        }
      }),
      db.webinarRegistration.findMany({
        where: { tenantId: session.tenant.id }
      }),
      db.webinarReminder.findMany({
        where: { tenantId: session.tenant.id }
      }),
      db.webinarSession.findMany({
        where: { tenantId: session.tenant.id }
      })
    ]);

    const liveWebinars = webinars.filter((item: any) => item.status === "LIVE");
    const completedWebinars = webinars.filter((item: any) => item.status === "ON_DEMAND" || item.status === "COMPLETED");
    const attendedRegistrations = registrations.filter(
      (item: any) => item.status === "ATTENDED" || item.status === "CHECKED_IN"
    );

    return {
      totalWebinars: webinars.length,
      liveWebinars: liveWebinars.length,
      completedWebinars: completedWebinars.length,
      totalRegistrations: registrations.length,
      attendedRegistrations: attendedRegistrations.length,
      totalSessions: sessions.length,
      totalReminders: reminders.length,
      scheduledReminders: reminders.filter((item: any) => item.status === "SCHEDULED").length,
      attendanceRate: registrations.length
        ? Math.round((attendedRegistrations.length / registrations.length) * 100)
        : 0,
      aiSummary:
        webinars[0]?.aiSummary ??
        "StepUp Webinar is ready for registration funnels, live hosting, and attendee analytics."
    };
  },

  async exportData(session: RequestSession, query: ExportWebinarsQueryInput) {
    const { format, ...filters } = query;
    const [webinars, summary] = await Promise.all([
      this.listWebinars(session, filters),
      this.getSummary(session)
    ]);

    if (format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: { summary, webinars }
      };
    }

    const rows = webinars.items.flatMap((webinar: any) => {
      if (!webinar.registrations.length) {
        return [{
          title: webinar.title,
          slug: webinar.slug,
          status: webinar.status,
          registrationMode: webinar.registrationMode,
          capacity: webinar.capacity,
          registrationCount: webinar.registrationCount,
          attendanceRate: webinar.attendanceRate,
          registrantName: "",
          registrantEmail: "",
          registrationStatus: "",
          source: "",
          watchMinutes: ""
        }];
      }

      return webinar.registrations.map((registration: any) => ({
        title: webinar.title,
        slug: webinar.slug,
        status: webinar.status,
        registrationMode: webinar.registrationMode,
        capacity: webinar.capacity,
        registrationCount: webinar.registrationCount,
        attendanceRate: webinar.attendanceRate,
        registrantName: registration.registrantName,
        registrantEmail: registration.registrantEmail,
        registrationStatus: registration.status,
        source: registration.source,
        watchMinutes: registration.watchMinutes
      }));
    });

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows)
    };
  },

  async getAnalytics(session: RequestSession, webinarId: string) {
    const webinar = await getOwnedWebinar(session, webinarId);

    const [registrations, sessions, reminders] = await Promise.all([
      db.webinarRegistration.findMany({
        where: {
          tenantId: session.tenant.id,
          webinarId: webinar.id
        },
        orderBy: { createdAt: "desc" }
      }),
      db.webinarSession.findMany({
        where: {
          tenantId: session.tenant.id,
          webinarId: webinar.id
        },
        orderBy: [{ startedAt: "desc" }, { createdAt: "desc" }]
      }),
      db.webinarReminder.findMany({
        where: {
          tenantId: session.tenant.id,
          webinarId: webinar.id
        },
        orderBy: { scheduledFor: "asc" }
      })
    ]);

    const attended = registrations.filter(
      (item: any) => item.status === "ATTENDED" || item.status === "CHECKED_IN"
    );
    const noShows = registrations.filter((item: any) => item.status === "NO_SHOW");
    const checkedIn = registrations.filter((item: any) => item.status === "CHECKED_IN");
    const attendedOnly = registrations.filter((item: any) => item.status === "ATTENDED");
    const totalWatchMinutes = registrations.reduce((sum: number, item: any) => sum + item.watchMinutes, 0);
    const averageWatchMinutes = registrations.length ? Math.round(totalWatchMinutes / registrations.length) : 0;
    const peakAttendees = sessions.reduce(
      (max: number, item: any) => Math.max(max, item.peakAttendees ?? 0),
      0
    );
    const reminderAudience = reminders.reduce((sum: number, item: any) => sum + (item.audienceCount ?? 0), 0);

    return {
      webinar: enrichWebinar({
        ...webinar,
        reminders
      }),
      registrations,
      reminders,
      sessions,
      summary: {
        totalRegistrations: registrations.length,
        attended: attended.length,
        checkedIn: checkedIn.length,
        attendedOnly: attendedOnly.length,
        noShows: noShows.length,
        liveSessions: sessions.filter((item: any) => item.status === "LIVE").length,
        totalWatchMinutes,
        averageWatchMinutes,
        peakAttendees,
        scheduledReminders: reminders.filter((item: any) => item.status === "SCHEDULED").length,
        sentReminders: reminders.filter((item: any) => item.status === "SENT").length,
        reminderAudience
      },
      statusBreakdown: buildStatusBreakdown(registrations),
      sourceBreakdown: buildSourceBreakdown(registrations),
      campaignBreakdown: buildCampaignBreakdown(registrations),
      companyBreakdown: buildCompanyBreakdown(registrations),
      funnel: {
        registered: registrations.filter((item: any) => item.status !== "CANCELLED").length,
        checkedIn: checkedIn.length,
        attended: attendedOnly.length,
        noShow: noShows.length
      },
      engagement: {
        watchMinutesPerRegistrant: averageWatchMinutes,
        peakAttendees,
        liveSessionCount: sessions.filter((item: any) => item.status === "LIVE").length,
        onDemandSessionCount: sessions.filter((item: any) => item.status === "ENDED").length
      }
    };
  },

  async createWebinar(session: RequestSession, input: CreateWebinarInput) {
    const created = await db.webinar.create({
      data: {
        tenantId: session.tenant.id,
        hostUserId: session.user.id,
        title: input.title,
        slug: input.slug,
        description: input.description,
        scheduledStartAt: input.scheduledStartAt ? new Date(input.scheduledStartAt) : undefined,
        scheduledEndAt: input.scheduledEndAt ? new Date(input.scheduledEndAt) : undefined,
        timezone: input.timezone,
        registrationMode: input.registrationMode,
        capacity: input.capacity,
        isPublic: input.isPublic,
        recordingEnabled: input.recordingEnabled,
        status: input.scheduledStartAt ? "SCHEDULED" : "DRAFT",
        aiSummary: `StepUp will summarize registrations, hosts, and attendee behavior for ${input.title}.`
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "webinar.create",
        entityType: "webinar",
        entityId: created.id,
        payload: JSON.stringify({
          slug: created.slug,
          registrationMode: created.registrationMode,
          capacity: created.capacity
        })
      }
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "webinar",
      sourceRef: created.id,
      title: `Webinar published: ${created.title}`,
      content: `Webinar ${created.title} is configured for ${created.registrationMode.toLowerCase()} registration with capacity ${created.capacity}.`,
      tags: ["webinar", created.registrationMode.toLowerCase()]
    });

    return created;
  },

  async createReminder(session: RequestSession, webinarId: string, input: CreateWebinarReminderInput) {
    const webinar = await getOwnedWebinar(session, webinarId);
    const scheduledFor = new Date(input.scheduledFor);
    const audienceCount = await countReminderAudience(session.tenant.id, webinar.id, input.audienceSegment);
    const status = scheduledFor.getTime() <= Date.now() ? "SENT" : "SCHEDULED";
    const sentAt = status === "SENT" ? scheduledFor : null;

    const created = await db.webinarReminder.create({
      data: {
        tenantId: session.tenant.id,
        webinarId: webinar.id,
        createdBy: session.user.id,
        title: input.title,
        channel: input.channel,
        audienceSegment: input.audienceSegment,
        scheduledFor,
        status,
        subject: input.subject,
        message: input.message,
        audienceCount,
        sentAt
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "webinar.reminder.create",
        entityType: "webinar_reminder",
        entityId: created.id,
        payload: JSON.stringify({
          webinarId: webinar.id,
          channel: created.channel,
          audienceSegment: created.audienceSegment,
          audienceCount: created.audienceCount
        })
      }
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "webinar",
      sourceRef: created.id,
      title: `Webinar reminder scheduled: ${created.title}`,
      content: `${created.channel} reminder for ${webinar.title} targets ${created.audienceCount} attendees on ${created.scheduledFor.toISOString()}.`,
      tags: ["webinar", "reminder", created.channel.toLowerCase()]
    });

    return created;
  },

  async dispatchDueReminders(session: RequestSession, webinarId: string) {
    const webinar = await getOwnedWebinar(session, webinarId);
    const dueReminders = await db.webinarReminder.findMany({
      where: {
        tenantId: session.tenant.id,
        webinarId: webinar.id,
        status: "SCHEDULED",
        scheduledFor: { lte: new Date() }
      },
      orderBy: { scheduledFor: "asc" }
    });

    if (!dueReminders.length) {
      return { sentCount: 0, webinarId: webinar.id };
    }

    await Promise.all(
      dueReminders.map((reminder: any) =>
        db.webinarReminder.update({
          where: { id: reminder.id },
          data: {
            status: "SENT",
            sentAt: new Date()
          }
        })
      )
    );

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "webinar.reminder.dispatch",
        entityType: "webinar",
        entityId: webinar.id,
        payload: JSON.stringify({ sentCount: dueReminders.length })
      }
    });

    return {
      webinarId: webinar.id,
      sentCount: dueReminders.length
    };
  },

  async registerForWebinar(session: RequestSession, webinarId: string, input: RegisterWebinarInput) {
    const webinar = await getOwnedWebinar(session, webinarId);
    const normalizedEmail = input.registrantEmail.toLowerCase();

    if (webinar.registrationMode === "CLOSED") {
      throw new Error("Webinar registration is closed.");
    }

    if (webinar.registrationMode === "INVITE_ONLY" && input.source !== "INVITE" && input.source !== "WORKSPACE") {
      throw new Error("This webinar is invite only.");
    }

    const registrationCount = await db.webinarRegistration.count({
      where: {
        tenantId: session.tenant.id,
        webinarId: webinar.id,
        status: { not: "CANCELLED" }
      }
    });

    if (registrationCount >= webinar.capacity) {
      throw new Error("Webinar capacity reached.");
    }

    const created = await db.webinarRegistration.upsert({
      where: {
        tenantId_webinarId_registrantEmail: {
          tenantId: session.tenant.id,
          webinarId: webinar.id,
          registrantEmail: normalizedEmail
        }
      },
      create: {
        tenantId: session.tenant.id,
        webinarId: webinar.id,
        registrantName: input.registrantName,
        registrantEmail: normalizedEmail,
        company: input.company,
        source: input.source,
        utmCampaign: input.utmCampaign,
        metadata: input.metadata ?? {},
        status: "REGISTERED"
      },
      update: {
        registrantName: input.registrantName,
        company: input.company,
        source: input.source,
        utmCampaign: input.utmCampaign,
        metadata: input.metadata ?? {},
        status: "REGISTERED"
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "webinar.registration.upsert",
        entityType: "webinar_registration",
        entityId: created.id,
        payload: JSON.stringify({
          webinarId: webinar.id,
          source: created.source,
          company: created.company
        })
      }
    });

    await atmaIngestService.addPersonalMemory(session, {
      source: "WEBINAR",
      title: `Webinar registration captured: ${webinar.title}`,
      content: `${created.registrantName} registered for ${webinar.title} using ${created.registrantEmail}.`,
      tags: ["webinar", "registration"]
    });

    return created;
  },

  async registerForPublicWebinar(tenantSlug: string, webinarSlug: string, input: RegisterWebinarInput) {
    const tenant = await getTenantBySlugOrThrow(tenantSlug);
    const webinar = await db.webinar.findFirst({
      where: {
        tenantId: tenant.id,
        slug: webinarSlug,
        isPublic: true
      }
    });

    if (!webinar) {
      throw new Error("Webinar not found.");
    }

    if (webinar.registrationMode === "CLOSED") {
      throw new Error("Webinar registration is closed.");
    }

    if (webinar.registrationMode === "INVITE_ONLY" && input.source !== "INVITE") {
      throw new Error("This webinar is invite only.");
    }

    const normalizedEmail = input.registrantEmail.toLowerCase();
    const registrationCount = await db.webinarRegistration.count({
      where: {
        tenantId: tenant.id,
        webinarId: webinar.id,
        status: { not: "CANCELLED" }
      }
    });

    const existing = await db.webinarRegistration.findFirst({
      where: {
        tenantId: tenant.id,
        webinarId: webinar.id,
        registrantEmail: normalizedEmail
      }
    });

    if (!existing && registrationCount >= webinar.capacity) {
      throw new Error("Webinar capacity reached.");
    }

    const created = await db.webinarRegistration.upsert({
      where: {
        tenantId_webinarId_registrantEmail: {
          tenantId: tenant.id,
          webinarId: webinar.id,
          registrantEmail: normalizedEmail
        }
      },
      create: {
        tenantId: tenant.id,
        webinarId: webinar.id,
        registrantName: input.registrantName,
        registrantEmail: normalizedEmail,
        company: input.company,
        source: input.source,
        utmCampaign: input.utmCampaign,
        metadata: input.metadata ?? {},
        status: "REGISTERED"
      },
      update: {
        registrantName: input.registrantName,
        company: input.company,
        source: input.source,
        utmCampaign: input.utmCampaign,
        metadata: input.metadata ?? {},
        status: "REGISTERED"
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        actorId: null,
        action: "webinar.registration.public_upsert",
        entityType: "webinar_registration",
        entityId: created.id,
        payload: JSON.stringify({
          webinarId: webinar.id,
          source: created.source,
          company: created.company
        })
      }
    });

    return {
      registrationId: created.id,
      webinarId: webinar.id,
      status: created.status,
      webinarTitle: webinar.title
    };
  },

  async joinWebinar(session: RequestSession, webinarId: string, input: JoinWebinarInput) {
    const webinar = await getOwnedWebinar(session, webinarId);
    const activeSession =
      (await getLiveWebinarSession(session, webinar.id)) ??
      (await createLiveWebinarSession(session, webinar, {
        title: `${webinar.title} live session`
      }));

    if (input.role === "ATTENDEE") {
      await db.webinarRegistration.upsert({
        where: {
          tenantId_webinarId_registrantEmail: {
            tenantId: session.tenant.id,
            webinarId: webinar.id,
            registrantEmail: session.user.email.toLowerCase()
          }
        },
        create: {
          tenantId: session.tenant.id,
          webinarId: webinar.id,
          registrantName: session.user.fullName,
          registrantEmail: session.user.email.toLowerCase(),
          source: "WORKSPACE",
          status: "CHECKED_IN",
          checkedInAt: new Date(),
          metadata: {
            joinedFrom: "workspace"
          }
        },
        update: {
          registrantName: session.user.fullName,
          source: "WORKSPACE",
          status: "CHECKED_IN",
          checkedInAt: new Date()
        }
      });
    }

    const participantCount = await db.webinarRegistration.count({
      where: {
        tenantId: session.tenant.id,
        webinarId: webinar.id,
        status: { in: ["CHECKED_IN", "ATTENDED"] }
      }
    });

    await db.webinarSession.update({
      where: { id: activeSession.id },
      data: {
        peakAttendees: Math.max(activeSession.peakAttendees ?? 0, participantCount)
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "webinar.join",
        entityType: "webinar_session",
        entityId: activeSession.id,
        payload: JSON.stringify({
          webinarId: webinar.id,
          role: input.role
        })
      }
    });

    const joinToken = await issueWebinarJoinToken({
      tenantId: session.tenant.id,
      tenantSlug: session.tenant.slug,
      webinar,
      sessionId: activeSession.id,
      identity: session.user.id,
      participantName: session.user.fullName,
      role: input.role
    });

    return {
      webinar,
      session: activeSession,
      joinUrl: `/workspace/webinar?webinar=${webinar.slug}`,
      participantCount,
      ...joinToken
    };
  },

  async joinPublicWebinar(tenantSlug: string, webinarSlug: string, input: PublicJoinWebinarInput) {
    const tenant = await getTenantBySlugOrThrow(tenantSlug);
    const webinar = await db.webinar.findFirst({
      where: {
        tenantId: tenant.id,
        slug: webinarSlug,
        isPublic: true
      }
    });

    if (!webinar) {
      throw new Error("Webinar not found.");
    }

    const activeSession = await getLiveWebinarSessionForTenant(tenant.id, webinar.id);

    if (!activeSession) {
      throw new Error("Webinar is not live yet.");
    }

    const normalizedEmail = input.registrantEmail.toLowerCase();
    const existing = await db.webinarRegistration.findFirst({
      where: {
        tenantId: tenant.id,
        webinarId: webinar.id,
        registrantEmail: normalizedEmail
      }
    });

    if (!existing && webinar.registrationMode === "CLOSED") {
      throw new Error("Webinar registration is closed.");
    }

    if (!existing && webinar.registrationMode === "INVITE_ONLY") {
      throw new Error("This webinar is invite only.");
    }

    const activeRegistrationCount = await db.webinarRegistration.count({
      where: {
        tenantId: tenant.id,
        webinarId: webinar.id,
        status: { not: "CANCELLED" }
      }
    });

    if (!existing && activeRegistrationCount >= webinar.capacity) {
      throw new Error("Webinar capacity reached.");
    }

    const registration = await db.webinarRegistration.upsert({
      where: {
        tenantId_webinarId_registrantEmail: {
          tenantId: tenant.id,
          webinarId: webinar.id,
          registrantEmail: normalizedEmail
        }
      },
      create: {
        tenantId: tenant.id,
        webinarId: webinar.id,
        registrantName: input.registrantName,
        registrantEmail: normalizedEmail,
        company: input.company,
        source: "PUBLIC_WEB",
        status: "CHECKED_IN",
        checkedInAt: new Date(),
        metadata: {
          joinedFrom: "public-webinar-page"
        }
      },
      update: {
        registrantName: input.registrantName,
        company: input.company,
        status: "CHECKED_IN",
        checkedInAt: new Date()
      }
    });

    const participantCount = await db.webinarRegistration.count({
      where: {
        tenantId: tenant.id,
        webinarId: webinar.id,
        status: { in: ["CHECKED_IN", "ATTENDED"] }
      }
    });

    await db.webinarSession.update({
      where: { id: activeSession.id },
      data: {
        peakAttendees: Math.max(activeSession.peakAttendees ?? 0, participantCount)
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        actorId: null,
        action: "webinar.public_join",
        entityType: "webinar_registration",
        entityId: registration.id,
        payload: JSON.stringify({
          webinarId: webinar.id,
          sessionId: activeSession.id
        })
      }
    });

    const joinToken = await issueWebinarJoinToken({
      tenantId: tenant.id,
      tenantSlug: tenant.slug,
      webinar,
      sessionId: activeSession.id,
      identity: registration.id,
      participantName: input.registrantName,
      role: "ATTENDEE"
    });

    return {
      webinarId: webinar.id,
      webinarTitle: webinar.title,
      registrationId: registration.id,
      participantCount,
      joinUrl: `/webinar/${webinar.slug}?tenant=${tenant.slug}`,
      ...joinToken
    };
  },

  async startSession(session: RequestSession, webinarId: string, input: StartWebinarSessionInput) {
    const webinar = await getOwnedWebinar(session, webinarId);
    const existingLive = await getLiveWebinarSession(session, webinar.id);

    if (existingLive) {
      return existingLive;
    }

    return createLiveWebinarSession(session, webinar, input);
  },

  async endSession(
    session: RequestSession,
    webinarId: string,
    sessionId: string,
    input: EndWebinarSessionInput
  ) {
    const webinar = await getOwnedWebinar(session, webinarId);
    const liveSession = await db.webinarSession.findFirst({
      where: {
        id: sessionId,
        tenantId: session.tenant.id,
        webinarId: webinar.id
      }
    });

    if (!liveSession) {
      throw new Error("Webinar session not found.");
    }

    const ended = await db.webinarSession.update({
      where: { id: liveSession.id },
      data: {
        status: "ENDED",
        endedAt: new Date(),
        summary: input.summary ?? liveSession.summary,
        recordingUrl: input.recordingUrl ?? liveSession.recordingUrl,
        peakAttendees: input.peakAttendees ?? liveSession.peakAttendees,
        totalWatchMinutes: input.totalWatchMinutes ?? liveSession.totalWatchMinutes
      }
    });

    await db.webinar.update({
      where: { id: webinar.id },
      data: {
        status: "ON_DEMAND",
        aiSummary: ended.summary ?? webinar.aiSummary
      }
    });

    await db.webinarRegistration.updateMany({
      where: {
        tenantId: session.tenant.id,
        webinarId: webinar.id,
        status: "CHECKED_IN"
      },
      data: {
        attendedAt: new Date(),
        status: "ATTENDED"
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "webinar.session.end",
        entityType: "webinar_session",
        entityId: ended.id,
        payload: JSON.stringify({
          webinarId: webinar.id,
          peakAttendees: ended.peakAttendees,
          totalWatchMinutes: ended.totalWatchMinutes
        })
      }
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "webinar",
      sourceRef: ended.id,
      title: `Webinar summary captured: ${ended.title}`,
      content: ended.summary ?? `Webinar ${ended.title} completed with ${ended.peakAttendees} peak attendees.`,
      tags: ["webinar", "summary", "analytics"]
    });

    return ended;
  },

  async updateRegistration(
    session: RequestSession,
    webinarId: string,
    registrationId: string,
    input: UpdateWebinarRegistrationInput
  ) {
    const webinar = await getOwnedWebinar(session, webinarId);
    const registration = await db.webinarRegistration.findFirst({
      where: {
        id: registrationId,
        tenantId: session.tenant.id,
        webinarId: webinar.id
      }
    });

    if (!registration) {
      throw new Error("Webinar registration not found.");
    }

    const updated = await db.webinarRegistration.update({
      where: { id: registration.id },
      data: {
        status: input.status,
        watchMinutes: input.watchMinutes ?? registration.watchMinutes,
        checkedInAt:
          input.status === "CHECKED_IN" || input.status === "ATTENDED"
            ? registration.checkedInAt ?? new Date()
            : registration.checkedInAt,
        attendedAt: input.status === "ATTENDED" ? registration.attendedAt ?? new Date() : registration.attendedAt
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "webinar.registration.update",
        entityType: "webinar_registration",
        entityId: updated.id,
        payload: JSON.stringify({
          webinarId: webinar.id,
          status: updated.status,
          watchMinutes: updated.watchMinutes
        })
      }
    });

    return updated;
  },

  async syncAttendance(
    session: RequestSession,
    webinarId: string,
    input: SyncWebinarAttendanceInput
  ) {
    const webinar = await getOwnedWebinar(session, webinarId);
    const registration = await db.webinarRegistration.findFirst({
      where: {
        tenantId: session.tenant.id,
        webinarId: webinar.id,
        ...(input.registrationId ? { id: input.registrationId } : {}),
        ...(input.registrantEmail ? { registrantEmail: input.registrantEmail.toLowerCase() } : {})
      }
    });

    if (!registration) {
      throw new Error("Webinar registration not found.");
    }

    const updated = await db.webinarRegistration.update({
      where: { id: registration.id },
      data: {
        status: input.status,
        watchMinutes: Math.max(registration.watchMinutes ?? 0, input.watchMinutes),
        checkedInAt:
          input.status === "CHECKED_IN" || input.status === "ATTENDED"
            ? registration.checkedInAt ?? new Date()
            : registration.checkedInAt,
        attendedAt:
          input.status === "ATTENDED"
            ? registration.attendedAt ?? new Date()
            : registration.attendedAt
      }
    });

    await refreshWebinarSessionTotals(session.tenant.id, webinar.id);

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "webinar.attendance.sync",
        entityType: "webinar_registration",
        entityId: updated.id,
        payload: JSON.stringify({
          webinarId: webinar.id,
          status: updated.status,
          watchMinutes: updated.watchMinutes
        })
      }
    });

    return updated;
  },

  async syncPublicAttendance(
    tenantSlug: string,
    webinarSlug: string,
    input: SyncWebinarAttendanceInput
  ) {
    const tenant = await getTenantBySlugOrThrow(tenantSlug);
    const webinar = await db.webinar.findFirst({
      where: {
        tenantId: tenant.id,
        slug: webinarSlug,
        isPublic: true
      }
    });

    if (!webinar) {
      throw new Error("Webinar not found.");
    }

    const registration = await db.webinarRegistration.findFirst({
      where: {
        tenantId: tenant.id,
        webinarId: webinar.id,
        ...(input.registrationId ? { id: input.registrationId } : {}),
        ...(input.registrantEmail ? { registrantEmail: input.registrantEmail.toLowerCase() } : {})
      }
    });

    if (!registration) {
      throw new Error("Webinar registration not found.");
    }

    const updated = await db.webinarRegistration.update({
      where: { id: registration.id },
      data: {
        status: input.status,
        watchMinutes: Math.max(registration.watchMinutes ?? 0, input.watchMinutes),
        checkedInAt:
          input.status === "CHECKED_IN" || input.status === "ATTENDED"
            ? registration.checkedInAt ?? new Date()
            : registration.checkedInAt,
        attendedAt:
          input.status === "ATTENDED"
            ? registration.attendedAt ?? new Date()
            : registration.attendedAt
      }
    });

    await refreshWebinarSessionTotals(tenant.id, webinar.id);

    await prisma.auditLog.create({
      data: {
        tenantId: tenant.id,
        actorId: null,
        action: "webinar.public_attendance.sync",
        entityType: "webinar_registration",
        entityId: updated.id,
        payload: JSON.stringify({
          webinarId: webinar.id,
          status: updated.status,
          watchMinutes: updated.watchMinutes
        })
      }
    });

    return updated;
  }
};
