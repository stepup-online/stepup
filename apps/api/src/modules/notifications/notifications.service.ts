import { prisma } from "../../lib/prisma";
import { enqueueJob, queueNames } from "../../lib/queue";
import { publishTenantEvent } from "../../lib/realtime";
import { emitTenantSocketEvent, emitUserSocketEvent } from "../../lib/socket";
import type { RequestSession } from "../../types/fastify";
import type {
  BulkUpdatePreferencesInput,
  CreateNotificationInput,
  UpdateNotificationPreferenceInput
} from "./notifications.schema";

const db = prisma as any;

export type NotificationPreference = {
  category: string;
  emailEnabled: boolean;
  pushEnabled: boolean;
  inAppEnabled: boolean;
  digestFrequency: "IMMEDIATE" | "DAILY" | "WEEKLY";
};

export async function resolveEffectivePreferences(
  tenantId: string,
  userIds: string[],
  category: string
): Promise<Map<string, NotificationPreference>> {
  const map = new Map<string, NotificationPreference>();

  if (!userIds.length) {
    return map;
  }

  const preferences = await db.notificationPreference.findMany({
    where: {
      tenantId,
      userId: {
        in: userIds
      },
      category
    }
  });

  for (const pref of preferences) {
    map.set(pref.userId, pref as NotificationPreference);
  }

  for (const userId of userIds) {
    if (!map.has(userId)) {
      map.set(userId, {
        category,
        emailEnabled: true,
        pushEnabled: true,
        inAppEnabled: true,
        digestFrequency: "IMMEDIATE"
      });
    }
  }

  return map;
}

export async function setUserPreference(
  tenantId: string,
  userId: string,
  preference: NotificationPreference
) {
  return db.notificationPreference.upsert({
    where: {
      tenantId_userId_category: {
        tenantId,
        userId,
        category: preference.category
      }
    },
    update: {
      emailEnabled: preference.emailEnabled,
      pushEnabled: preference.pushEnabled,
      inAppEnabled: preference.inAppEnabled,
      digestFrequency: preference.digestFrequency
    },
    create: {
      tenantId,
      userId,
      category: preference.category,
      emailEnabled: preference.emailEnabled,
      pushEnabled: preference.pushEnabled,
      inAppEnabled: preference.inAppEnabled,
      digestFrequency: preference.digestFrequency
    }
  });
}

export async function buildPreferenceMap(tenantId: string, userId: string): Promise<Map<string, NotificationPreference>> {
  const preferences = await db.notificationPreference.findMany({
    where: {
      tenantId,
      userId
    }
  });

  const map = new Map<string, NotificationPreference>();
  for (const pref of preferences) {
    map.set(pref.category, pref as NotificationPreference);
  }
  return map;
}

type DeliverNotificationInput = {
  tenantId: string;
  userIds: string[];
  title: string;
  body: string;
  type?: string;
  category?: string;
  actionLabel?: string;
  actionUrl?: string;
  sourceType?: string;
  sourceId?: string;
  metadataJson?: unknown;
  createdBy?: string | null;
};

async function createNotificationRecipients(input: DeliverNotificationInput) {
  const userIds = Array.from(new Set(input.userIds.filter(Boolean)));

  if (!userIds.length) {
    return null;
  }

  const category = input.category ?? "GENERAL";
  const preferencesMap = await resolveEffectivePreferences(input.tenantId, userIds, category);

  const allowedUserIds = userIds.filter((userId) => {
    const pref = preferencesMap.get(userId);
    return pref?.inAppEnabled ?? true;
  });

  if (!allowedUserIds.length) {
    return null;
  }

  const notification = await db.notification.create({
    data: {
      tenantId: input.tenantId,
      title: input.title,
      body: input.body,
      type: input.type ?? "INFO",
      category,
      actionLabel: input.actionLabel,
      actionUrl: input.actionUrl,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      metadataJson: input.metadataJson,
      createdBy: input.createdBy ?? undefined
    }
  });

    const recipientRows = allowedUserIds.map((userId) => ({
        tenantId: input.tenantId,
        notificationId: notification.id,
        userId
      }));

    await db.notificationRecipient.createMany({
      data: recipientRows
    });

    await enqueueJob(queueNames.notifications, "notification.fanout", {
      notificationId: notification.id,
      tenantId: input.tenantId,
      userIds: allowedUserIds
    });

    emitTenantSocketEvent(input.tenantId, "notification:new", {
      tenantId: input.tenantId,
      notificationId: notification.id,
      userIds: allowedUserIds,
      title: notification.title,
      category: notification.category,
      type: notification.type
    });

    for (const userId of allowedUserIds) {
      emitUserSocketEvent(userId, "notification:new", {
        tenantId: input.tenantId,
        notificationId: notification.id,
        userId,
        title: notification.title,
        body: notification.body,
        category: notification.category,
        type: notification.type,
        actionLabel: notification.actionLabel,
        actionUrl: notification.actionUrl
      });
    }

    return notification;
  }

export const notificationsService = {
  async seedNotificationFeed(session: RequestSession) {
    const existingCount = await db.notificationRecipient.count({
      where: {
        tenantId: session.tenant.id,
        userId: session.user.id
      }
    });

    if (existingCount > 0) {
      return;
    }

    await createNotificationRecipients({
      tenantId: session.tenant.id,
      userIds: [session.user.id],
      title: `Welcome to ${session.tenant.name}`,
      body:
        "This notification center tracks workspace alerts, role changes, finance events, and shared operational updates.",
      type: "INFO",
      category: "SYSTEM",
      actionLabel: "Open workspace",
      actionUrl: "/workspace",
      sourceType: "workspace",
      sourceId: session.tenant.id
    });
  },

  async listNotifications(
    session: RequestSession,
    options: {
      status?: string;
      limit?: number;
    } = {}
  ) {
    await this.seedNotificationFeed(session);

    const normalizedStatus =
      options.status && options.status !== "ALL" ? options.status : undefined;
    const limit = Math.min(Math.max(options.limit ?? 20, 1), 100);

    const where = {
      tenantId: session.tenant.id,
      userId: session.user.id,
      ...(normalizedStatus ? { status: normalizedStatus } : {})
    };

    const [items, total, unread, read, archived] = await Promise.all([
      db.notificationRecipient.findMany({
        where,
        include: {
          notification: true
        },
        orderBy: [{ createdAt: "desc" }],
        take: limit
      }),
      db.notificationRecipient.count({
        where: {
          tenantId: session.tenant.id,
          userId: session.user.id
        }
      }),
      db.notificationRecipient.count({
        where: {
          tenantId: session.tenant.id,
          userId: session.user.id,
          status: "UNREAD"
        }
      }),
      db.notificationRecipient.count({
        where: {
          tenantId: session.tenant.id,
          userId: session.user.id,
          status: "READ"
        }
      }),
      db.notificationRecipient.count({
        where: {
          tenantId: session.tenant.id,
          userId: session.user.id,
          status: "ARCHIVED"
        }
      })
    ]);

    return {
      items: items.map((item: any) => ({
        recipientId: item.id,
        status: item.status,
        readAt: item.readAt,
        createdAt: item.createdAt,
        title: item.notification.title,
        body: item.notification.body,
        type: item.notification.type,
        category: item.notification.category,
        actionLabel: item.notification.actionLabel,
        actionUrl: item.notification.actionUrl,
        sourceType: item.notification.sourceType,
        sourceId: item.notification.sourceId
      })),
      summary: {
        total,
        unread,
        read,
        archived
      }
    };
  },

  async createNotification(session: RequestSession, input: CreateNotificationInput) {
    let userIds = input.userIds ?? [];

    if (input.broadcastToAll) {
      const users = await db.user.findMany({
        where: {
          tenantId: session.tenant.id,
          isActive: true
        },
        select: {
          id: true
        }
      });

      userIds = users.map((user: any) => user.id);
    } else if (userIds.length) {
      const users = await db.user.findMany({
        where: {
          tenantId: session.tenant.id,
          id: {
            in: userIds
          }
        },
        select: {
          id: true
        }
      });

      if (users.length !== Array.from(new Set(userIds)).length) {
        throw new Error("One or more notification recipients do not exist.");
      }

      userIds = users.map((user: any) => user.id);
    } else {
      userIds = [session.user.id];
    }

    const created = await createNotificationRecipients({
      tenantId: session.tenant.id,
      userIds,
      title: input.title,
      body: input.body,
      type: input.type,
      category: input.category,
      actionLabel: input.actionLabel,
      actionUrl: input.actionUrl,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      createdBy: session.user.id
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "notifications.create",
        entityType: "notification",
        entityId: created?.id ?? "unknown",
        payload: JSON.stringify({
          userCount: userIds.length,
          title: input.title,
          broadcastToAll: input.broadcastToAll
        })
      }
    });

    publishTenantEvent({
      tenantId: session.tenant.id,
      topic: "notifications",
      type: "notification.created",
      payload: {
        notificationId: created?.id ?? null,
        recipientsCreated: userIds.length
      }
    });

    return {
      notificationId: created?.id ?? null,
      recipientsCreated: userIds.length
    };
  },

  async markAsRead(session: RequestSession, recipientId: string) {
    const existing = await db.notificationRecipient.findFirst({
      where: {
        id: recipientId,
        tenantId: session.tenant.id,
        userId: session.user.id
      }
    });

    if (!existing) {
      throw new Error("Notification not found.");
    }

    if (existing.status === "READ") {
      return this.listNotifications(session);
    }

    await db.notificationRecipient.update({
      where: {
        id: existing.id
      },
      data: {
        status: "READ",
        readAt: new Date()
      }
    });

    publishTenantEvent({
      tenantId: session.tenant.id,
      topic: "notifications",
      type: "notification.read",
      payload: {
        recipientId: existing.id,
        userId: session.user.id
      }
    });

    return this.listNotifications(session);
  },

  async markAllAsRead(session: RequestSession) {
    await db.notificationRecipient.updateMany({
      where: {
        tenantId: session.tenant.id,
        userId: session.user.id,
        status: "UNREAD"
      },
      data: {
        status: "READ",
        readAt: new Date()
      }
    });

    publishTenantEvent({
      tenantId: session.tenant.id,
      topic: "notifications",
      type: "notification.read-all",
      payload: {
        userId: session.user.id
      }
    });

    return this.listNotifications(session);
  },

  async createForUsers(input: DeliverNotificationInput) {
    return createNotificationRecipients(input);
  }
};
