import { prisma } from "../../lib/prisma";
import { emitChatSocketEvent, emitTenantSocketEvent } from "../../lib/socket";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type { RequestSession } from "../../types/fastify";
import type {
  ChatOpsQueueQueryInput,
  CreateChatMessageInput,
  CreateChatRoomInput,
  CreateCommunityInput,
  ExportChatRoomQueryInput,
  ExportChatSuiteQueryInput,
  ListChatMessagesQueryInput,
  ListChatRoomsQueryInput,
  MarkChatMessageReadInput,
  ModerateChatMemberInput,
  ReactToChatMessageInput,
  ReportChatMessageInput,
  ReplyToChatMessageInput,
  SearchChatMessagesQueryInput,
  UpdateChatRoomInput,
  UploadChatPublicKeyInput
} from "./chat.schema";

const db = prisma as any;

const chatRoomPublicKeys = new Map<string, Array<{ userId: string; publicKey: string; uploadedAt: Date }>>();
const chatThreadReplies = new Map<string, string[]>();
const chatBannedUsers = new Map<string, Set<string>>();
const chatMutedUsers = new Map<string, Set<string>>();
const chatMessageReports = new Map<string, Array<{ reportedBy: string; reason: string; reportedAt: Date }>>();

function asStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === "string");
}

function buildChatTxtExport(room: any, messages: any[]) {
  const roomHeader = [
    `Room: ${room.name ?? room.id}`,
    `Mode: ${room.chatMode}`,
    `Type: ${room.type}`,
    `Members: ${asStringArray(room.members).join(", ")}`,
    `Encryption: ${room.encryptionMode}`,
    room.description ? `Description: ${room.description}` : null,
    ""
  ]
    .filter(Boolean)
    .join("\n");

  return [
    roomHeader,
    ...messages.map((message: any) =>
      [
        `[${new Date(message.createdAt).toISOString()}] ${message.senderId}`,
        message.content,
        Object.keys(message.reactions ?? {}).length ? `Reactions: ${JSON.stringify(message.reactions ?? {})}` : null,
        ""
      ]
        .filter(Boolean)
        .join("\n")
    )
  ].join("\n------------------------------\n");
}

function uniqueMembers(...groups: Array<string[] | undefined>) {
  return Array.from(new Set(groups.flatMap((group) => group ?? [])));
}

function hoursBetween(from: string | Date | null | undefined, to = Date.now()) {
  if (!from) {
    return 0;
  }

  return Math.max(0, (to - new Date(from).getTime()) / (1000 * 60 * 60));
}

function toCsvValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  const normalized =
    typeof value === "string"
      ? value
      : typeof value === "number" || typeof value === "boolean"
        ? String(value)
        : JSON.stringify(value);

  return `"${normalized.replace(/"/g, '""')}"`;
}

function toCsv(rows: Array<Record<string, unknown>>): string {
  if (!rows.length) {
    return "";
  }

  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>())
  );

  return [
    headers.join(","),
    ...rows.map((row: Record<string, unknown>) => headers.map((header) => toCsvValue(row[header])).join(","))
  ].join("\n");
}

async function getRoomOrThrow(session: RequestSession, roomId: string) {
  const room = await db.chatRoomEntity.findFirst({
    where: {
      id: roomId,
      tenantId: session.tenant.id
    }
  });

  if (!room) {
    throw new Error("Chat room not found.");
  }

  return room;
}

async function requireRoomMembership(session: RequestSession, roomId: string) {
  const room = await getRoomOrThrow(session, roomId);

  if (!asStringArray(room.members).includes(session.user.id)) {
    throw new Error("You are not a member of this chat room.");
  }

  return room;
}

function getRoomBlockers(room: any) {
  const members = asStringArray(room.members);
  const blockers: string[] = [];

  if (room.chatMode === "DIRECT" && members.length !== 2) {
    blockers.push("direct_room_member_mismatch");
  }

  if (room.chatMode === "COMMUNITY" && !room.communitySpaceId) {
    blockers.push("community_link_missing");
  }

  if (room.backupEnabled && (!room.backupProvider || !room.backupTarget)) {
    blockers.push("backup_configuration_incomplete");
  }

  return blockers;
}

function validateRoomConfiguration(room: {
  chatMode: string;
  members: string[];
  backupEnabled: boolean;
  backupProvider?: string | null;
  backupTarget?: string | null;
  communitySpaceId?: string | null;
}) {
  if (room.chatMode === "DIRECT" && room.members.length !== 2) {
    throw new Error("Direct chat rooms must have exactly two members.");
  }

  if (room.chatMode === "COMMUNITY" && !room.communitySpaceId) {
    throw new Error("Community chat rooms must be linked to a Space community.");
  }

  if (room.backupEnabled && (!room.backupProvider || !room.backupTarget)) {
    throw new Error("Backup-enabled chat rooms need both a backup provider and backup target.");
  }
}

type ChatOpsQueueItem = {
  roomId: string;
  roomName: string;
  chatMode: string;
  type: string;
  memberCount: number;
  unreadBacklogCount: number;
  staleUnreadCount: number;
  blockerCount: number;
  reasons: string[];
  latestActivityAt: string | Date | null;
  priority: "critical" | "high" | "medium";
};

export const chatService = {
  async getSummary(session: RequestSession) {
    const allRooms = await db.chatRoomEntity.findMany({
      where: { tenantId: session.tenant.id },
      include: { messages: true }
    });
    const rooms = allRooms.filter((room: any) => asStringArray(room.members).includes(session.user.id));

    const messages = rooms.flatMap((room: any) => room.messages ?? []);

    return {
      totalRooms: rooms.length,
      directRooms: rooms.filter((room: any) => room.chatMode === "DIRECT").length,
      teamRooms: rooms.filter((room: any) => room.chatMode === "TEAM").length,
      communityRooms: rooms.filter((room: any) => room.chatMode === "COMMUNITY").length,
      unreadMessages: messages.filter(
        (message: any) => !asStringArray(message.readBy).includes(session.user.id)
      ).length
    };
  },
  async getSuiteReport(session: RequestSession) {
    const [allRooms, allMessages, communities] = await Promise.all([
      db.chatRoomEntity.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: [{ lastMessageAt: "desc" }, { updatedAt: "desc" }]
      }),
      db.chatMessageEntity.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { createdAt: "desc" }
      }),
      db.communitySpace.findMany({
        where: { tenantId: session.tenant.id },
        select: {
          id: true,
          name: true,
          memberCount: true,
          isPublic: true
        },
        orderBy: { updatedAt: "desc" }
      })
    ]);

    const rooms = allRooms.filter((room: any) => asStringArray(room.members).includes(session.user.id));
    const roomIds = new Set(rooms.map((room: any) => room.id));
    const messages = allMessages.filter((message: any) => roomIds.has(message.roomId));

    const modeMix = rooms.reduce((accumulator: Record<string, number>, room: any) => {
      accumulator[room.chatMode] = (accumulator[room.chatMode] ?? 0) + 1;
      return accumulator;
    }, {});
    const typeMix = rooms.reduce((accumulator: Record<string, number>, room: any) => {
      accumulator[room.type] = (accumulator[room.type] ?? 0) + 1;
      return accumulator;
    }, {});
    const encryptionMix = rooms.reduce((accumulator: Record<string, number>, room: any) => {
      accumulator[room.encryptionMode] = (accumulator[room.encryptionMode] ?? 0) + 1;
      return accumulator;
    }, {});
    const contributorMix = messages.reduce((accumulator: Record<string, number>, message: any) => {
      accumulator[message.senderId] = (accumulator[message.senderId] ?? 0) + 1;
      return accumulator;
    }, {});

    return {
      totals: {
        rooms: rooms.length,
        directRooms: rooms.filter((room: any) => room.chatMode === "DIRECT").length,
        teamRooms: rooms.filter((room: any) => room.chatMode === "TEAM").length,
        communityRooms: rooms.filter((room: any) => room.chatMode === "COMMUNITY").length,
        messages: messages.length,
        unreadMessages: messages.filter((message: any) => !asStringArray(message.readBy).includes(session.user.id)).length,
        backupsEnabled: rooms.filter((room: any) => room.backupEnabled).length,
        linkedCommunities: rooms.filter((room: any) => Boolean(room.communitySpaceId)).length
      },
      modeMix,
      typeMix,
      encryptionMix,
      topContributors: (Object.entries(contributorMix) as Array<[string, number]>)
        .sort((left, right) => right[1] - left[1])
        .slice(0, 8)
        .map(([senderId, count]) => ({ senderId, count })),
      recentRooms: rooms.slice(0, 8).map((room: any) => ({
        id: room.id,
        name: room.name,
        type: room.type,
        chatMode: room.chatMode,
        backupEnabled: room.backupEnabled,
        backupProvider: room.backupProvider,
        encryptionMode: room.encryptionMode,
        memberCount: asStringArray(room.members).length,
        lastMessageAt: room.lastMessageAt
      })),
      linkedCommunities: communities.slice(0, 8)
    };
  },
  async exportData(session: RequestSession, input: ExportChatSuiteQueryInput) {
    const report = await this.getSuiteReport(session);

    if (input.format === "json") {
      return {
        format: "json" as const,
        filename: "chat-suite-export.json",
        content: JSON.stringify(report, null, 2)
      };
    }

    const rows: Array<Record<string, unknown>> = [
      ...Object.entries(report.totals).map(([metric, value]) => ({
        section: "totals",
        key: metric,
        value
      })),
      ...Object.entries(report.modeMix).map(([mode, count]) => ({
        section: "modes",
        key: mode,
        value: count
      })),
      ...Object.entries(report.typeMix).map(([type, count]) => ({
        section: "types",
        key: type,
        value: count
      })),
      ...Object.entries(report.encryptionMix).map(([mode, count]) => ({
        section: "encryption",
        key: mode,
        value: count
      })),
      ...report.topContributors.map((contributor: { senderId: string; count: number }) => ({
        section: "contributors",
        senderId: contributor.senderId,
        count: contributor.count
      })),
      ...report.recentRooms.map((room: {
        id: string;
        name: string | null;
        type: string;
        chatMode: string;
        backupEnabled: boolean;
        backupProvider: string | null;
        encryptionMode: string;
        memberCount: number;
        lastMessageAt: string | Date | null;
      }) => ({
        section: "rooms",
        id: room.id,
        name: room.name,
        type: room.type,
        chatMode: room.chatMode,
        backupEnabled: room.backupEnabled,
        backupProvider: room.backupProvider,
        encryptionMode: room.encryptionMode,
        memberCount: room.memberCount,
        lastMessageAt: room.lastMessageAt
      })),
      ...report.linkedCommunities.map((community: { id: string; name: string; memberCount: number; isPublic: boolean }) => ({
        section: "communities",
        id: community.id,
        name: community.name,
        memberCount: community.memberCount,
        isPublic: community.isPublic
      }))
    ];

    return {
      format: "csv" as const,
      filename: "chat-suite-export.csv",
      content: toCsv(rows)
    };
  },
  async getOpsQueue(session: RequestSession, input: ChatOpsQueueQueryInput) {
    const [rooms, messages] = await Promise.all([
      db.chatRoomEntity.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: [{ lastMessageAt: "desc" }, { updatedAt: "desc" }]
      }),
      db.chatMessageEntity.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { createdAt: "desc" }
      })
    ]);

    const roomMessageMap = new Map<string, any[]>();
    for (const message of messages) {
      const existing = roomMessageMap.get(message.roomId) ?? [];
      existing.push(message);
      roomMessageMap.set(message.roomId, existing);
    }

    const items = rooms
      .filter((room: any) => asStringArray(room.members).includes(session.user.id))
      .map((room: any) => {
        const roomMessages = roomMessageMap.get(room.id) ?? [];
        const blockers = getRoomBlockers(room);
        const unreadMessages = roomMessages.filter((message: any) => !asStringArray(message.readBy).includes(session.user.id));
        const staleUnreadCount = unreadMessages.filter((message: any) => hoursBetween(message.createdAt) >= 12).length;
        const unreadBacklogCount = unreadMessages.length;
        const latestActivityAt = roomMessages[0]?.createdAt ?? room.lastMessageAt ?? null;
        const needsAttention =
          blockers.length > 0 || staleUnreadCount > 0 || unreadBacklogCount >= 10 || (roomMessages.length === 0 && room.chatMode !== "DIRECT");

        if (!needsAttention) {
          return null;
        }

        const reasons = [
          ...blockers,
          ...(staleUnreadCount > 0 ? ["stale_unread_messages"] : []),
          ...(unreadBacklogCount >= 10 ? ["unread_backlog"] : []),
          ...(roomMessages.length === 0 && room.chatMode !== "DIRECT" ? ["room_empty"] : [])
        ];

        const priorityScore =
          blockers.length * 30 +
          (staleUnreadCount > 0 ? 25 : 0) +
          (unreadBacklogCount >= 10 ? 20 : unreadBacklogCount >= 5 ? 10 : 0) +
          (roomMessages.length === 0 && room.chatMode !== "DIRECT" ? 5 : 0);

        return {
          roomId: room.id,
          roomName: room.name ?? room.type,
          chatMode: room.chatMode,
          type: room.type,
          memberCount: asStringArray(room.members).length,
          unreadBacklogCount,
          staleUnreadCount,
          blockerCount: blockers.length,
          reasons,
          latestActivityAt,
          priority: priorityScore >= 50 ? "critical" : priorityScore >= 30 ? "high" : "medium"
        };
      })
      .filter((item: ChatOpsQueueItem | null): item is ChatOpsQueueItem => Boolean(item))
      .sort((left: ChatOpsQueueItem, right: ChatOpsQueueItem) => {
        const priorityOrder = { critical: 3, high: 2, medium: 1 };
        if (priorityOrder[right.priority] !== priorityOrder[left.priority]) {
          return priorityOrder[right.priority] - priorityOrder[left.priority];
        }
        return new Date(right.latestActivityAt ?? 0).getTime() - new Date(left.latestActivityAt ?? 0).getTime();
      })
      .slice(0, input.limit);

    return {
      totals: {
        items: items.length,
        critical: items.filter((item: ChatOpsQueueItem) => item.priority === "critical").length,
        high: items.filter((item: ChatOpsQueueItem) => item.priority === "high").length,
        unreadBacklogRooms: items.filter((item: ChatOpsQueueItem) => item.reasons.includes("unread_backlog")).length,
        readinessBlockedRooms: items.filter((item: ChatOpsQueueItem) => item.blockerCount > 0).length
      },
      items
    };
  },

  async listRooms(session: RequestSession, query: ListChatRoomsQueryInput) {
    const allRooms = await db.chatRoomEntity.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1
        }
      },
      orderBy: [{ lastMessageAt: "desc" }, { updatedAt: "desc" }]
    });
    const memberRooms = allRooms.filter((room: any) => asStringArray(room.members).includes(session.user.id));
    const startIndex = (query.page - 1) * query.pageSize;
    const rooms = memberRooms.slice(startIndex, startIndex + query.pageSize);
    const total = memberRooms.length;

    const items = rooms.map((room: any) => ({
      ...room,
      members: asStringArray(room.members),
      memberCount: asStringArray(room.members).length,
      lastMessage: room.messages[0] ?? null
    }));

    return {
      items,
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        hasNextPage: startIndex + rooms.length < total
      }
    };
  },

  async listContacts(session: RequestSession) {
    return db.user.findMany({
      where: {
        tenantId: session.tenant.id,
        isActive: true
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        lastLoginAt: true
      },
      orderBy: { fullName: "asc" }
    });
  },

  async listCommunities(session: RequestSession) {
    return db.communitySpace.findMany({
      where: {
        tenantId: session.tenant.id
      },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        mode: true,
        isPublic: true,
        memberCount: true
      },
      orderBy: { updatedAt: "desc" }
    });
  },

  async listMessages(session: RequestSession, roomId: string, query: ListChatMessagesQueryInput) {
    await requireRoomMembership(session, roomId);

    const where = { tenantId: session.tenant.id, roomId };
    const [items, total] = await Promise.all([
      db.chatMessageEntity.findMany({
        where,
        orderBy: { createdAt: "asc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize
      }),
      db.chatMessageEntity.count({ where })
    ]);

    return {
      items,
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        hasNextPage: query.page * query.pageSize < total
      }
    };
  },

  async createRoom(session: RequestSession, input: CreateChatRoomInput) {
    const members = Array.from(new Set([session.user.id, ...input.members]));
    validateRoomConfiguration({
      chatMode: input.chatMode,
      members,
      backupEnabled: input.backupEnabled,
      backupProvider: input.backupProvider,
      backupTarget: input.backupTarget,
      communitySpaceId: input.communitySpaceId
    });
    const validMembers = await db.user.findMany({
      where: {
        tenantId: session.tenant.id,
        id: { in: members }
      },
      select: { id: true }
    });

    if (validMembers.length !== members.length) {
      throw new Error("One or more chat members do not belong to this tenant.");
    }

    let derivedName = input.name;

    if (!derivedName && input.chatMode === "DIRECT" && members.length === 2) {
      const directContacts = await db.user.findMany({
        where: {
          tenantId: session.tenant.id,
          id: { in: members.filter((id) => id !== session.user.id) }
        },
        select: { fullName: true }
      });

      derivedName = directContacts[0]?.fullName ?? "Direct chat";
    }

    const created = await db.chatRoomEntity.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        name: derivedName,
        type: input.type,
        chatMode: input.chatMode,
        description: input.description,
        members: validMembers.map((member: { id: string }) => member.id),
        backupEnabled: input.backupEnabled,
        backupProvider: input.backupProvider,
        backupTarget: input.backupTarget,
        encryptionMode: input.encryptionMode,
        communitySpaceId: input.communitySpaceId
      }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "chat.room.create",
        entityType: "chat_room",
        entityId: created.id,
        payload: JSON.stringify({
          type: created.type,
          chatMode: created.chatMode,
          backupEnabled: created.backupEnabled,
          backupProvider: created.backupProvider,
          encryptionMode: created.encryptionMode,
          communitySpaceId: created.communitySpaceId
        })
      }
    });
    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "chat",
      sourceRef: created.id,
      title: `Chat room created: ${created.name ?? created.type}`,
      content: `A ${created.chatMode.toLowerCase()} ${created.type.toLowerCase()} room was created for collaboration${created.description ? ` with description: ${created.description}` : ""}.${created.backupEnabled ? ` Backup provider: ${created.backupProvider ?? "configured"}.` : ""} Encryption mode: ${created.encryptionMode}.`,
      tags: ["chat", created.type.toLowerCase(), created.chatMode.toLowerCase()]
    });

    emitTenantSocketEvent(session.tenant.id, "chat:room", {
      tenantId: session.tenant.id,
      roomId: created.id,
      action: "created",
      room: created
    });

    return created;
  },

  async updateRoom(session: RequestSession, roomId: string, input: UpdateChatRoomInput) {
    const existing = await requireRoomMembership(session, roomId);
    const members = input.members ? uniqueMembers([session.user.id], input.members) : asStringArray(existing.members);
    validateRoomConfiguration({
      chatMode: existing.chatMode,
      members,
      backupEnabled: input.backupEnabled ?? existing.backupEnabled,
      backupProvider: input.backupProvider ?? existing.backupProvider,
      backupTarget: input.backupTarget ?? existing.backupTarget,
      communitySpaceId: existing.communitySpaceId
    });

    if (input.members) {
      const validMembers = await db.user.findMany({
        where: {
          tenantId: session.tenant.id,
          id: { in: members }
        },
        select: { id: true }
      });

      if (validMembers.length !== members.length) {
        throw new Error("One or more chat members do not belong to this tenant.");
      }
    }

    const updated = await db.chatRoomEntity.update({
      where: { id: existing.id },
      data: {
        name: input.name,
        description: input.description,
        backupEnabled: input.backupEnabled,
        backupProvider: input.backupProvider,
        backupTarget: input.backupTarget,
        encryptionMode: input.encryptionMode,
        members
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "chat.room.update",
        entityType: "chat_room",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    emitTenantSocketEvent(session.tenant.id, "chat:room", {
      tenantId: session.tenant.id,
      roomId: updated.id,
      action: "updated",
      room: updated
    });

    return updated;
  },

  async duplicateRoom(session: RequestSession, roomId: string) {
    const room = await requireRoomMembership(session, roomId);
    const duplicated = await db.chatRoomEntity.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        name: `${room.name ?? room.type} copy`,
        type: room.type,
        chatMode: room.chatMode,
        description: room.description,
        members: asStringArray(room.members),
        backupEnabled: room.backupEnabled,
        backupProvider: room.backupProvider,
        backupTarget: room.backupTarget,
        encryptionMode: room.encryptionMode,
        communitySpaceId: room.communitySpaceId
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "chat.room.duplicate",
        entityType: "chat_room",
        entityId: duplicated.id,
        payload: JSON.stringify({ sourceRoomId: room.id })
      }
    });

    emitTenantSocketEvent(session.tenant.id, "chat:room", {
      tenantId: session.tenant.id,
      roomId: duplicated.id,
      action: "duplicated",
      room: duplicated
    });

    return duplicated;
  },

  async deleteRoom(session: RequestSession, roomId: string) {
    const room = await requireRoomMembership(session, roomId);

    await db.chatMessageEntity.deleteMany({
      where: {
        tenantId: session.tenant.id,
        roomId: room.id
      }
    });

    await db.chatRoomEntity.delete({
      where: { id: room.id }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "chat.room.delete",
        entityType: "chat_room",
        entityId: room.id,
        payload: JSON.stringify({ name: room.name, chatMode: room.chatMode })
      }
    });

    emitTenantSocketEvent(session.tenant.id, "chat:room", {
      tenantId: session.tenant.id,
      roomId: room.id,
      action: "deleted"
    });
  },

  async leaveRoom(session: RequestSession, roomId: string) {
    const room = await requireRoomMembership(session, roomId);
    const members = asStringArray(room.members).filter((memberId) => memberId !== session.user.id);
    const updated = await db.chatRoomEntity.update({
      where: { id: room.id },
      data: { members }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "chat.room.leave",
        entityType: "chat_room",
        entityId: updated.id,
        payload: JSON.stringify({ leftUserId: session.user.id })
      }
    });

    emitTenantSocketEvent(session.tenant.id, "chat:room", {
      tenantId: session.tenant.id,
      roomId: updated.id,
      action: "left",
      room: updated
    });

    return updated;
  },

  async createMessage(session: RequestSession, input: CreateChatMessageInput) {
    const room = await requireRoomMembership(session, input.roomId);

    const created = await db.chatMessageEntity.create({
      data: {
        tenantId: session.tenant.id,
        roomId: input.roomId,
        senderId: session.user.id,
        type: input.type,
        content: input.content,
        reactions: {},
        deliveredTo: asStringArray(room.members).filter((memberId) => memberId !== session.user.id),
        readBy: [session.user.id]
      }
    });
    await db.chatRoomEntity.update({
      where: { id: room.id },
      data: { lastMessageAt: created.createdAt }
    });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "chat.message.create", entityType: "chat_message", entityId: created.id } });
    await atmaIngestService.addPersonalMemory(session, {
      source: "CHAT",
      title: "Chat topic captured",
      content: `You sent a ${created.type.toLowerCase()} message in room ${created.roomId}: ${created.content.slice(0, 220)}`,
      tags: ["chat", created.type.toLowerCase()]
    });

    emitChatSocketEvent(room.id, "chat:message", {
      tenantId: session.tenant.id,
      roomId: room.id,
      message: created
    });

    return created;
  },

  async markMessageRead(session: RequestSession, input: MarkChatMessageReadInput) {
    const existing = await db.chatMessageEntity.findFirst({
      where: {
        id: input.messageId,
        tenantId: session.tenant.id
      }
    });

    if (!existing) {
      throw new Error("Chat message not found.");
    }

    await requireRoomMembership(session, existing.roomId);

    const readBy = Array.from(new Set([...asStringArray(existing.readBy), session.user.id]));
    const updated = await db.chatMessageEntity.update({
      where: { id: existing.id },
      data: { readBy }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "chat.message.read",
        entityType: "chat_message",
        entityId: updated.id
      }
    });

    emitChatSocketEvent(existing.roomId, "chat:read", {
      tenantId: session.tenant.id,
      roomId: existing.roomId,
      messageId: updated.id,
      userId: session.user.id,
      readBy
    });

    return updated;
  },

  async reactToMessage(session: RequestSession, input: ReactToChatMessageInput) {
    const existing = await db.chatMessageEntity.findFirst({
      where: {
        id: input.messageId,
        tenantId: session.tenant.id
      }
    });

    if (!existing) {
      throw new Error("Chat message not found.");
    }

    await requireRoomMembership(session, existing.roomId);

    const currentReactions =
      typeof existing.reactions === "object" && existing.reactions ? existing.reactions : {};
    const emojiUsers = Array.isArray(currentReactions[input.emoji]) ? currentReactions[input.emoji] : [];
    const nextEmojiUsers = emojiUsers.includes(session.user.id)
      ? emojiUsers.filter((userId: string) => userId !== session.user.id)
      : [...emojiUsers, session.user.id];
    const reactions = {
      ...currentReactions,
      [input.emoji]: nextEmojiUsers
    };

    const updated = await db.chatMessageEntity.update({
      where: { id: existing.id },
      data: { reactions }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "chat.message.react",
        entityType: "chat_message",
        entityId: updated.id,
        payload: JSON.stringify({ emoji: input.emoji, reacted: nextEmojiUsers.includes(session.user.id) })
      }
    });

    emitChatSocketEvent(existing.roomId, "chat:message", {
      tenantId: session.tenant.id,
      roomId: existing.roomId,
      message: updated,
      mutation: "reaction"
    });

    return updated;
  },

  async exportRoom(session: RequestSession, roomId: string, _query: ExportChatRoomQueryInput) {
    const room = await requireRoomMembership(session, roomId);
    const messages = await db.chatMessageEntity.findMany({
      where: {
        tenantId: session.tenant.id,
        roomId: room.id
      },
      orderBy: { createdAt: "asc" }
    });

    const payload = {
      exportedAt: new Date().toISOString(),
      tenantId: session.tenant.id,
      room: {
        id: room.id,
        name: room.name,
        type: room.type,
        chatMode: room.chatMode,
        description: room.description,
        members: asStringArray(room.members),
        backupEnabled: room.backupEnabled,
        backupProvider: room.backupProvider,
        backupTarget: room.backupTarget,
        encryptionMode: room.encryptionMode,
        communitySpaceId: room.communitySpaceId
      },
      messages: messages.map((message: any) => ({
        id: message.id,
        senderId: message.senderId,
        type: message.type,
        content: message.content,
        createdAt: message.createdAt,
        deliveredTo: asStringArray(message.deliveredTo),
        readBy: asStringArray(message.readBy),
        reactions: message.reactions ?? {}
      }))
    };

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "chat.room.export",
        entityType: "chat_room",
        entityId: room.id,
        payload: JSON.stringify({
          roomId: room.id,
          messageCount: messages.length,
          backupProvider: room.backupProvider
        })
      }
    });

    if (_query.format === "txt") {
      return {
        filename: `stepup-chat-${room.id}.txt`,
        payload: buildChatTxtExport(room, messages)
      };
    }

    return {
      filename: `stepup-chat-${room.id}.json`,
      payload
    };
  },
  async getRoomReport(session: RequestSession, roomId: string) {
    const room = await requireRoomMembership(session, roomId);
    const messages = await db.chatMessageEntity.findMany({
      where: {
        tenantId: session.tenant.id,
        roomId: room.id
      },
      orderBy: { createdAt: "asc" }
    });

    const contributorCounts = messages.reduce((accumulator: Record<string, number>, item: any) => {
      accumulator[item.senderId] = (accumulator[item.senderId] ?? 0) + 1;
      return accumulator;
    }, {} as Record<string, number>);
    const readCount = messages.reduce((total: number, item: any) => total + asStringArray(item.readBy).length, 0);
    const reactionCount = messages.reduce((total: number, item: any) => {
      const reactions = typeof item.reactions === "object" && item.reactions ? item.reactions : {};
      return total + Object.values(reactions).reduce((sum: number, users) => sum + asStringArray(users).length, 0);
    }, 0);

    return {
      room: {
        id: room.id,
        name: room.name,
        type: room.type,
        chatMode: room.chatMode,
        backupEnabled: room.backupEnabled,
        backupProvider: room.backupProvider,
        encryptionMode: room.encryptionMode
      },
      totals: {
        messages: messages.length,
        contributors: Object.keys(contributorCounts).length,
        reads: readCount,
        reactions: reactionCount,
        unreadMessages: messages.filter((item: any) => !asStringArray(item.readBy).includes(session.user.id)).length
      },
      topContributors: (Object.entries(contributorCounts) as Array<[string, number]>)
        .sort((left, right) => right[1] - left[1])
        .slice(0, 5)
        .map(([senderId, count]) => ({ senderId, count })),
      latestActivityAt: messages[messages.length - 1]?.createdAt ?? null
    };
  },

  async uploadPublicKey(session: RequestSession, roomId: string, input: UploadChatPublicKeyInput) {
    await requireRoomMembership(session, roomId);
    const existing = chatRoomPublicKeys.get(roomId) ?? [];
    const filtered = existing.filter((entry) => entry.userId !== session.user.id);
    filtered.push({ userId: session.user.id, publicKey: input.publicKey, uploadedAt: new Date() });
    chatRoomPublicKeys.set(roomId, filtered);

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "chat.room.publicKey.upload",
        entityType: "chat_room",
        entityId: roomId
      }
    });

    return { roomId, userId: session.user.id, uploadedAt: new Date().toISOString() };
  },

  async downloadPublicKey(session: RequestSession, roomId: string) {
    await requireRoomMembership(session, roomId);
    const keys = chatRoomPublicKeys.get(roomId) ?? [];
    return {
      roomId,
      keys: keys.map((k) => ({ userId: k.userId, publicKey: k.publicKey, uploadedAt: k.uploadedAt.toISOString() }))
    };
  },

  async createCommunity(session: RequestSession, input: CreateCommunityInput) {
    const existing = await db.communitySpace.findFirst({
      where: { tenantId: session.tenant.id, slug: input.slug }
    });

    if (existing) {
      throw new Error("A community with this slug already exists.");
    }

    const created = await db.communitySpace.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        slug: input.slug,
        description: input.description,
        mode: input.mode,
        isPublic: input.isPublic,
        requireApproval: input.requireApproval,
        memberCount: 1
      }
    });

    await db.spaceMember.create({
      data: {
        tenantId: session.tenant.id,
        spaceId: created.id,
        userId: session.user.id,
        status: "ACTIVE",
        role: "ADMIN",
        joinedAt: new Date(),
        approvedAt: new Date(),
        approvedBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "chat.community.create",
        entityType: "community_space",
        entityId: created.id,
        payload: JSON.stringify({ name: created.name, slug: created.slug, mode: created.mode })
      }
    });

    return created;
  },

  async getCommunity(session: RequestSession, communityId: string) {
    const community = await db.communitySpace.findFirst({
      where: { id: communityId, tenantId: session.tenant.id },
      include: {
        members: {
          where: { status: "ACTIVE", leftAt: null },
          select: { userId: true, role: true, joinedAt: true }
        }
      }
    });

    if (!community) {
      throw new Error("Community not found.");
    }

    return community;
  },

  async joinCommunity(session: RequestSession, communityId: string) {
    const community = await db.communitySpace.findFirst({
      where: { id: communityId, tenantId: session.tenant.id }
    });

    if (!community) {
      throw new Error("Community not found.");
    }

    const existingMembership = await db.spaceMember.findFirst({
      where: { spaceId: communityId, userId: session.user.id }
    });

    if (existingMembership && !existingMembership.leftAt) {
      throw new Error("You are already a member of this community.");
    }

    if (existingMembership) {
      await db.spaceMember.update({
        where: { id: existingMembership.id },
        data: {
          status: "ACTIVE",
          leftAt: null,
          joinedAt: new Date()
        }
      });
    } else {
      await db.spaceMember.create({
        data: {
          tenantId: session.tenant.id,
          spaceId: communityId,
          userId: session.user.id,
          status: community.requireApproval ? "PENDING" : "ACTIVE",
          role: "MEMBER",
          ...(community.requireApproval ? {} : { joinedAt: new Date(), approvedAt: new Date(), approvedBy: session.user.id })
        }
      });
    }

    if (!community.requireApproval) {
      await db.communitySpace.update({
        where: { id: communityId },
        data: { memberCount: { increment: 1 } }
      });
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "chat.community.join",
        entityType: "community_space",
        entityId: communityId
      }
    });

    return { communityId, status: community.requireApproval ? "PENDING" : "ACTIVE" };
  },

  async leaveCommunity(session: RequestSession, communityId: string) {
    const community = await db.communitySpace.findFirst({
      where: { id: communityId, tenantId: session.tenant.id }
    });

    if (!community) {
      throw new Error("Community not found.");
    }

    const membership = await db.spaceMember.findFirst({
      where: { spaceId: communityId, userId: session.user.id, leftAt: null }
    });

    if (!membership) {
      throw new Error("You are not a member of this community.");
    }

    await db.spaceMember.update({
      where: { id: membership.id },
      data: {
        status: "LEFT",
        leftAt: new Date()
      }
    });

    await db.communitySpace.update({
      where: { id: communityId },
      data: { memberCount: { decrement: 1 } }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "chat.community.leave",
        entityType: "community_space",
        entityId: communityId
      }
    });

    return { communityId, status: "LEFT" };
  },

  async replyToMessage(session: RequestSession, input: ReplyToChatMessageInput) {
    const room = await requireRoomMembership(session, input.roomId);
    const parent = await db.chatMessageEntity.findFirst({
      where: { id: input.parentMessageId, tenantId: session.tenant.id }
    });

    if (!parent) {
      throw new Error("Parent message not found.");
    }

    const created = await db.chatMessageEntity.create({
      data: {
        tenantId: session.tenant.id,
        roomId: input.roomId,
        senderId: session.user.id,
        type: "TEXT",
        content: input.content,
        reactions: {},
        deliveredTo: asStringArray(room.members).filter((memberId) => memberId !== session.user.id),
        readBy: [session.user.id]
      }
    });

    const existingReplies = chatThreadReplies.get(input.parentMessageId) ?? [];
    existingReplies.push(created.id);
    chatThreadReplies.set(input.parentMessageId, existingReplies);

    await db.chatRoomEntity.update({
      where: { id: room.id },
      data: { lastMessageAt: created.createdAt }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "chat.message.reply",
        entityType: "chat_message",
        entityId: created.id,
        payload: JSON.stringify({ parentMessageId: input.parentMessageId })
      }
    });

    emitChatSocketEvent(room.id, "chat:message", {
      tenantId: session.tenant.id,
      roomId: room.id,
      message: created,
      mutation: "reply"
    });

    return created;
  },

  async searchMessages(session: RequestSession, input: SearchChatMessagesQueryInput) {
    const where: any = { tenantId: session.tenant.id };

    if (input.roomId) {
      await requireRoomMembership(session, input.roomId);
      where.roomId = input.roomId;
    } else {
      const memberRooms = await db.chatRoomEntity.findMany({
        where: { tenantId: session.tenant.id },
        select: { id: true, members: true }
      });
      const accessibleRoomIds = memberRooms
        .filter((room: any) => asStringArray(room.members).includes(session.user.id))
        .map((room: any) => room.id);
      where.roomId = { in: accessibleRoomIds };
    }

    const allMessages = await db.chatMessageEntity.findMany({
      where,
      orderBy: { createdAt: "desc" }
    });

    const filtered = allMessages.filter((message: any) =>
      message.content.toLowerCase().includes(input.q.toLowerCase())
    );

    const startIndex = (input.page - 1) * input.pageSize;
    const items = filtered.slice(startIndex, startIndex + input.pageSize);

    return {
      items,
      meta: {
        page: input.page,
        pageSize: input.pageSize,
        total: filtered.length,
        hasNextPage: startIndex + items.length < filtered.length
      }
    };
  },

  async moderateMember(session: RequestSession, input: ModerateChatMemberInput) {
    const room = await getRoomOrThrow(session, input.roomId);
    const members = asStringArray(room.members);

    if (!members.includes(session.user.id)) {
      throw new Error("You are not a member of this chat room.");
    }

    if (!members.includes(input.userId)) {
      throw new Error("Target user is not a member of this chat room.");
    }

    const roomKey = `${session.tenant.id}:${input.roomId}`;
    const bannedSet = chatBannedUsers.get(roomKey) ?? new Set<string>();
    const mutedSet = chatMutedUsers.get(roomKey) ?? new Set<string>();

    switch (input.action) {
      case "ban":
        bannedSet.add(input.userId);
        chatBannedUsers.set(roomKey, bannedSet);
        break;
      case "unban":
        bannedSet.delete(input.userId);
        chatBannedUsers.set(roomKey, bannedSet);
        break;
      case "mute":
        mutedSet.add(input.userId);
        chatMutedUsers.set(roomKey, mutedSet);
        break;
      case "unmute":
        mutedSet.delete(input.userId);
        chatMutedUsers.set(roomKey, mutedSet);
        break;
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: `chat.room.moderation.${input.action}`,
        entityType: "chat_room",
        entityId: input.roomId,
        payload: JSON.stringify({ targetUserId: input.userId })
      }
    });

    emitTenantSocketEvent(session.tenant.id, "chat:moderation", {
      tenantId: session.tenant.id,
      roomId: input.roomId,
      targetUserId: input.userId,
      action: input.action
    });

    return { roomId: input.roomId, userId: input.userId, action: input.action };
  },

  async reportMessage(session: RequestSession, input: ReportChatMessageInput) {
    const message = await db.chatMessageEntity.findFirst({
      where: { id: input.messageId, tenantId: session.tenant.id }
    });

    if (!message) {
      throw new Error("Chat message not found.");
    }

    await requireRoomMembership(session, message.roomId);

    const existing = chatMessageReports.get(input.messageId) ?? [];
    existing.push({ reportedBy: session.user.id, reason: input.reason, reportedAt: new Date() });
    chatMessageReports.set(input.messageId, existing);

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "chat.message.report",
        entityType: "chat_message",
        entityId: input.messageId,
        payload: JSON.stringify({ reason: input.reason })
      }
    });

    return { messageId: input.messageId, reports: existing.length };
  }
};
