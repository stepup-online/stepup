import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  MobileBatchInput,
  MobileDeeplinkInput,
  MobileExportQueryInput,
  MobileHeartbeatInput,
  MobileRuntimeConfigInput,
  RegisterMobileDeviceInput,
  UpdateMobileDeviceStatusInput,
  UpdateMobileNotificationStatusInput,
  MobileTelemetryInput,
  MobileCrashReportInput
} from "./mobile.schema";

type MobileOverviewReport = {
  metrics: {
    totalDevices: number;
    activeDevices: number;
    unreadNotifications: number;
    archivedNotifications: number;
  };
  devices: Array<{
    id: string;
    label: string;
    platform: string;
    status: string;
    appVersion: string | null;
    pushToken: string | null;
    lastSeenAt: Date | string | null;
  }>;
  notifications: Array<{
    id: string;
    status: string;
    createdAt: Date | string;
    notification: {
      title: string;
      body: string;
      category: string;
      actionUrl: string | null;
    };
  }>;
};

function daysSince(value: Date | string | null | undefined) {
  if (!value) {
    return null;
  }

  const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Math.floor((Date.now() - time) / (1000 * 60 * 60 * 24));
}

function getDeviceReadiness(device: any) {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const staleDays = daysSince(device.lastSeenAt);
  const version = device.appVersion?.trim() ?? "";
  const pushToken = device.pushToken?.trim() ?? "";

  if (!device.label?.trim()) {
    blockers.push("Device label is missing.");
  }

  if (!device.platform?.trim()) {
    blockers.push("Device platform is missing.");
  }

  if (device.status === "ACTIVE" && !pushToken) {
    blockers.push("Active devices need a push token before they are notification-ready.");
  }

  if (device.status === "ACTIVE" && !version) {
    warnings.push("App version is missing, so rollout tracking is incomplete.");
  }

  if (staleDays !== null && staleDays > 14 && device.status === "ACTIVE") {
    warnings.push("This active device has not checked in for more than 14 days.");
  }

  if (device.status === "PAUSED") {
    warnings.push("This device is paused and will miss mobile updates until reactivated.");
  }

  if (device.status === "DISABLED") {
    warnings.push("This device is disabled and should be removed if it is no longer trusted.");
  }

  const recommendedAction =
    blockers.length > 0
      ? "fix_device_setup"
      : staleDays !== null && staleDays > 14
        ? "reactivate_or_review"
        : device.status === "PAUSED"
          ? "resume_device"
          : "monitor_device";

  return {
    device: {
      id: device.id,
      label: device.label,
      platform: device.platform,
      status: device.status,
      appVersion: device.appVersion ?? null,
      lastSeenAt: device.lastSeenAt ? device.lastSeenAt.toISOString() : null
    },
    blockers,
    warnings,
    recommendedAction,
    metrics: {
      hasPushToken: Boolean(pushToken),
      hasAppVersion: Boolean(version),
      staleDays
    }
  };
}

function buildMobileTxtExport(report: MobileOverviewReport) {
  return [
    `Devices: ${report.metrics.totalDevices}`,
    `Active devices: ${report.metrics.activeDevices}`,
    `Unread notifications: ${report.metrics.unreadNotifications}`,
    `Archived notifications: ${report.metrics.archivedNotifications}`,
    "",
    "Devices",
    ...report.devices.map(
      (device) =>
        `- ${device.label} | ${device.platform} | ${device.status} | ${device.appVersion ?? "n/a"} | ${device.lastSeenAt ?? "never"}`
    ),
    "",
    "Notifications",
    ...report.notifications.map(
      (notification) =>
        `- ${notification.notification.title} | ${notification.status} | ${notification.notification.category} | ${notification.createdAt}`
    )
  ].join("\n");
}

function buildMobileCsvExport(report: MobileOverviewReport & {
  platformMix: Record<string, number>;
  notificationStatuses: Record<string, number>;
}) {
  const rows: string[] = [
    "section,label,platform,status,category,createdAt,lastSeenAt,appVersion,title",
    ...report.devices.map((device) =>
      [
        "device",
        device.label,
        device.platform,
        device.status,
        "",
        "",
        device.lastSeenAt ?? "",
        device.appVersion ?? "",
        ""
      ]
        .map((value) => `"${String(value).replace(/"/g, "\"\"")}"`)
        .join(",")
    ),
    ...report.notifications.map((notification) =>
      [
        "notification",
        "",
        "",
        notification.status,
        notification.notification.category,
        notification.createdAt,
        "",
        "",
        notification.notification.title
      ]
        .map((value) => `"${String(value).replace(/"/g, "\"\"")}"`)
        .join(",")
    )
  ];

  return rows.join("\n");
}

export const mobileService = {
  async getOverview(session: RequestSession) {
    const [devices, notifications] = await Promise.all([
      prisma.mobileDevice.findMany({
        where: { tenantId: session.tenant.id, userId: session.user.id },
        orderBy: { updatedAt: "desc" }
      }),
      prisma.notificationRecipient.findMany({
        where: { tenantId: session.tenant.id, userId: session.user.id },
        include: {
          notification: true
        },
        orderBy: { createdAt: "desc" },
        take: 10
      })
    ]);

    return {
      metrics: {
        totalDevices: devices.length,
        activeDevices: devices.filter((item) => item.status === "ACTIVE").length,
        unreadNotifications: notifications.filter((item) => item.status === "UNREAD").length,
        archivedNotifications: notifications.filter((item) => Boolean(item.archivedAt)).length
      },
      devices: devices.map((device) => ({
        id: device.id,
        label: device.label,
        platform: device.platform,
        status: device.status,
        appVersion: device.appVersion,
        pushToken: device.pushToken,
        lastSeenAt: device.lastSeenAt ? device.lastSeenAt.toISOString() : null
      })),
      notifications: notifications.map((item) => ({
        id: item.id,
        status: item.status,
        createdAt: item.createdAt.toISOString(),
        notification: {
          title: item.notification.title,
          body: item.notification.body,
          category: item.notification.category,
          actionUrl: item.notification.actionUrl
        }
      }))
    };
  },

  async getReport(session: RequestSession) {
    const overview = await mobileService.getOverview(session);
    const platformMix = overview.devices.reduce<Record<string, number>>((accumulator, device) => {
      accumulator[device.platform] = (accumulator[device.platform] ?? 0) + 1;
      return accumulator;
    }, {});

    const report: MobileOverviewReport & {
      platformMix: Record<string, number>;
      notificationStatuses: Record<string, number>;
    } = {
      ...overview,
      platformMix,
      notificationStatuses: overview.notifications.reduce<Record<string, number>>((accumulator, item) => {
        accumulator[item.status] = (accumulator[item.status] ?? 0) + 1;
        return accumulator;
      }, {})
    };

    return report;
  },

  async getOpsQueue(session: RequestSession) {
    const [devices, notifications] = await Promise.all([
      prisma.mobileDevice.findMany({
        where: { tenantId: session.tenant.id, userId: session.user.id },
        orderBy: { updatedAt: "desc" }
      }),
      prisma.notificationRecipient.findMany({
        where: { tenantId: session.tenant.id, userId: session.user.id },
        include: { notification: true },
        orderBy: { createdAt: "desc" },
        take: 20
      })
    ]);

    const deviceItems = devices
      .map((device) => {
        const readiness = getDeviceReadiness(device);
        const reasons = [...readiness.blockers, ...readiness.warnings];

        if (reasons.length === 0) {
          return null;
        }

        return {
          id: device.id,
          kind: "device",
          title: device.label,
          status: device.status,
          priority:
            readiness.blockers.length > 0
              ? "critical"
              : readiness.metrics.staleDays !== null && readiness.metrics.staleDays > 14
                ? "high"
                : "medium",
          reasons,
          recommendedAction: readiness.recommendedAction,
          updatedAt: device.updatedAt.toISOString()
        };
      })
      .filter(Boolean);

    const notificationItems = notifications
      .map((recipient) => {
        const createdDays = daysSince(recipient.createdAt) ?? 0;
        const reasons: string[] = [];

        if (recipient.status === "UNREAD" && createdDays > 3) {
          reasons.push("This mobile notification has remained unread for more than 3 days.");
        }

        if (recipient.status === "READ" && !recipient.notification.actionUrl && recipient.notification.category !== "SYSTEM") {
          reasons.push("This notification was read without an action link, so follow-up may be unclear.");
        }

        if (!reasons.length) {
          return null;
        }

        return {
          id: recipient.id,
          kind: "notification",
          title: recipient.notification.title,
          status: recipient.status,
          priority: recipient.status === "UNREAD" && createdDays > 7 ? "high" : "medium",
          reasons,
          recommendedAction: recipient.status === "UNREAD" ? "review_notification" : "confirm_follow_up",
          updatedAt: recipient.createdAt.toISOString()
        };
      })
      .filter(Boolean);

    const items = [...deviceItems, ...notificationItems].sort(
      (left: any, right: any) => +new Date(right.updatedAt) - +new Date(left.updatedAt)
    );

    return {
      summary: {
        total: items.length,
        critical: items.filter((item: any) => item.priority === "critical").length,
        high: items.filter((item: any) => item.priority === "high").length,
        medium: items.filter((item: any) => item.priority === "medium").length
      },
      items
    };
  },

  async getDeviceReadiness(session: RequestSession, deviceId: string) {
    const device = await prisma.mobileDevice.findFirst({
      where: {
        id: deviceId,
        tenantId: session.tenant.id,
        userId: session.user.id
      }
    });

    if (!device) {
      throw new Error("Mobile device not found.");
    }

    return getDeviceReadiness(device);
  },

  async exportOverview(session: RequestSession, input: MobileExportQueryInput) {
    const report = await mobileService.getReport(session);

    if (input.format === "json") {
      return JSON.stringify(report, null, 2);
    }

    if (input.format === "csv") {
      return buildMobileCsvExport(report);
    }

    return buildMobileTxtExport(report);
  },

  async registerDevice(session: RequestSession, input: RegisterMobileDeviceInput) {
    const created = await prisma.mobileDevice.create({
      data: {
        tenantId: session.tenant.id,
        userId: session.user.id,
        label: input.label,
        platform: input.platform,
        appVersion: input.appVersion,
        pushToken: input.pushToken,
        lastSeenAt: new Date(),
        status: "ACTIVE"
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mobile.device.register",
        entityType: "mobile_device",
        entityId: created.id,
        payload: JSON.stringify({ label: created.label, platform: created.platform })
      }
    });

    return created;
  },

  async updateDeviceStatus(
    session: RequestSession,
    deviceId: string,
    input: UpdateMobileDeviceStatusInput
  ) {
    const device = await prisma.mobileDevice.findFirst({
      where: {
        id: deviceId,
        tenantId: session.tenant.id,
        userId: session.user.id
      }
    });

    if (!device) {
      throw new Error("Mobile device not found.");
    }

    const updated = await prisma.mobileDevice.update({
      where: { id: device.id },
      data: {
        status: input.status,
        lastSeenAt: new Date()
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mobile.device.status",
        entityType: "mobile_device",
        entityId: updated.id,
        payload: JSON.stringify({ status: updated.status })
      }
    });

    return updated;
  },

  async deleteDevice(session: RequestSession, deviceId: string) {
    const device = await prisma.mobileDevice.findFirst({
      where: {
        id: deviceId,
        tenantId: session.tenant.id,
        userId: session.user.id
      }
    });

    if (!device) {
      throw new Error("Mobile device not found.");
    }

    await prisma.mobileDevice.delete({ where: { id: device.id } });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mobile.device.delete",
        entityType: "mobile_device",
        entityId: device.id,
        payload: JSON.stringify({ label: device.label, platform: device.platform })
      }
    });
  },

  async updateNotificationStatus(
    session: RequestSession,
    recipientId: string,
    input: UpdateMobileNotificationStatusInput
  ) {
    const existing = await prisma.notificationRecipient.findFirst({
      where: {
        id: recipientId,
        tenantId: session.tenant.id,
        userId: session.user.id
      }
    });

    if (!existing) {
      throw new Error("Mobile notification not found.");
    }

    const updated = await prisma.notificationRecipient.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        readAt: input.status === "READ" ? new Date() : input.status === "UNREAD" ? null : existing.readAt,
        archivedAt: input.status === "ARCHIVED" ? new Date() : null
      },
      include: {
        notification: true
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mobile.notification.status",
        entityType: "notification_recipient",
        entityId: updated.id,
        payload: JSON.stringify({ status: updated.status })
      }
    });

    return updated;
  },

  // Native app runtime APIs
  async heartbeat(session: RequestSession, deviceId: string, input: MobileHeartbeatInput) {
    const device = await prisma.mobileDevice.findFirst({
      where: { id: deviceId, tenantId: session.tenant.id, userId: session.user.id }
    });
    if (!device) throw new Error("Mobile device not found.");

    const updated = await prisma.mobileDevice.update({
      where: { id: device.id },
      data: {
        lastSeenAt: new Date(),
        appVersion: input.appVersion ?? device.appVersion
      }
    });

    return {
      id: updated.id,
      lastSeenAt: updated.lastSeenAt?.toISOString() ?? null,
      status: updated.status,
      appVersion: updated.appVersion
    };
  },

  async batchOperations(session: RequestSession, input: MobileBatchInput) {
    const results: Array<{ id: string; ok: boolean }> = [];

    for (const op of input.operations) {
      try {
        if (op.op === "mark_read") {
          await prisma.notificationRecipient.updateMany({
            where: { id: op.id, tenantId: session.tenant.id, userId: session.user.id },
            data: { status: "READ", readAt: new Date() }
          });
        } else if (op.op === "archive") {
          await prisma.notificationRecipient.updateMany({
            where: { id: op.id, tenantId: session.tenant.id, userId: session.user.id },
            data: { status: "ARCHIVED", archivedAt: new Date() }
          });
        } else if (op.op === "delete_device") {
          const device = await prisma.mobileDevice.findFirst({
            where: { id: op.id, tenantId: session.tenant.id, userId: session.user.id }
          });
          if (device) await prisma.mobileDevice.delete({ where: { id: device.id } });
        }
        results.push({ id: op.id, ok: true });
      } catch {
        results.push({ id: op.id, ok: false });
      }
    }

    return { processed: results.length, results };
  },

  async getRuntimeConfig(session: RequestSession, input: MobileRuntimeConfigInput) {
    return {
      platform: input.platform,
      apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000",
      minAppVersion: "1.0.0",
      features: {
        pushNotifications: true,
        biometricAuth: input.platform !== "WEB",
        offlineMode: input.platform !== "WEB",
        deeplinks: true,
        syncIntervalSeconds: 300
      },
      flags: {
        enableNewDashboard: true,
        enableRealtimeChat: false,
        enableAiSuggestions: true
      }
    };
  },

  async syncState(session: RequestSession) {
    const [devices, notifications] = await Promise.all([
      prisma.mobileDevice.findMany({
        where: { tenantId: session.tenant.id, userId: session.user.id },
        orderBy: { updatedAt: "desc" },
        take: 50
      }),
      prisma.notificationRecipient.findMany({
        where: { tenantId: session.tenant.id, userId: session.user.id, status: "UNREAD" },
        include: { notification: true },
        orderBy: { createdAt: "desc" },
        take: 50
      })
    ]);

    return {
      devices: devices.map((d) => ({
        id: d.id,
        label: d.label,
        platform: d.platform,
        status: d.status,
        appVersion: d.appVersion,
        lastSeenAt: d.lastSeenAt?.toISOString() ?? null
      })),
      notifications: notifications.map((n) => ({
        id: n.id,
        title: n.notification.title,
        body: n.notification.body,
        category: n.notification.category,
        actionUrl: n.notification.actionUrl,
        createdAt: n.createdAt.toISOString()
      })),
      syncToken: `${Date.now()}`
    };
  },

  async handleDeeplink(session: RequestSession, input: MobileDeeplinkInput) {
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mobile.deeplink",
        entityType: "mobile_deeplink",
        entityId: session.user.id,
        payload: JSON.stringify({ url: input.url, context: input.context })
      }
    });

    return {
      url: input.url,
      resolved: true,
      route: input.url.replace(/^stepup:\/\//, "/"),
      params: input.context ?? {}
    };
  },

  async recordTelemetry(session: RequestSession, input: MobileTelemetryInput) {
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mobile.telemetry.record",
        entityType: "mobile_telemetry",
        entityId: session.user.id,
        payload: JSON.stringify(input)
      }
    });
    return { ok: true };
  },

  async recordCrashReport(session: RequestSession, input: MobileCrashReportInput) {
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "mobile.crash.record",
        entityType: "mobile_crash",
        entityId: session.user.id,
        payload: JSON.stringify(input)
      }
    });
    return { ok: true };
  }
};
