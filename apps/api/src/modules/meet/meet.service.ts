import { prisma } from "../../lib/prisma";
import {
  deleteLivekitRoom,
  ensureLivekitRoom,
  generateLivekitToken,
  getLivekitRoomName,
} from "../../lib/livekit";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type { RequestSession } from "../../types/fastify";
import type {
  AppendTranscriptInput,
  CreateMeetRoomInput,
  EndMeetSessionInput,
  ExportMeetRoomQueryInput,
  ExportMeetSuiteQueryInput,
  GenerateMeetTokenInput,
  JoinMeetRoomInput,
  KickParticipantInput,
  ListMeetRoomsQueryInput,
  StartMeetSessionInput,
  StartRecordingInput,
  StopRecordingInput,
  UpdateMeetParticipantInput,
  UpdateMeetRoomInput,
  UpdateWebinarModeInput,
} from "./meet.schema";

const db = prisma as any;

type MeetRecording = {
  id: string;
  tenantId: string;
  roomId: string;
  sessionId: string;
  startedAt: Date;
  stoppedAt?: Date;
  status: "RUNNING" | "STOPPED";
  url?: string;
};

type MeetTranscriptSegment = {
  speaker: string;
  text: string;
  timestamp?: string;
  createdAt: Date;
};

const recordingsStore = new Map<string, MeetRecording[]>();
const transcriptsStore = new Map<string, MeetTranscriptSegment[]>();
const participantScreenShare = new Map<string, boolean>();
const roomWebinarMode = new Map<string, boolean>();

function getStoreKey(tenantId: string, roomId: string, sessionId: string) {
  return `${tenantId}:${roomId}:${sessionId}`;
}

function buildSessionSummary(
  roomName: string,
  participantCount: number,
  agenda?: string,
) {
  const agendaText = agenda ? ` Agenda: ${agenda}` : "";
  return `ATMA will summarize ${roomName} with ${participantCount} participants.${agendaText}`;
}

function getParticipantPermissions(role: string) {
  const normalizedRole = role.toUpperCase();
  if (normalizedRole === "ATTENDEE") {
    return {
      canPublish: false,
      canSubscribe: true,
      canPublishData: true,
    };
  }

  return {
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  };
}

function buildMeetTxtExport(room: any, sessions: any[], participants: any[]) {
  const header = [
    `Room: ${room.name}`,
    `Slug: ${room.slug}`,
    `Status: ${room.status}`,
    `Access: ${room.accessMode}`,
    `Recording: ${room.recordingEnabled ? "Enabled" : "Disabled"}`,
    `Participants: ${participants.length}`,
    `Sessions: ${sessions.length}`,
    "",
  ].join("\n");

  const sessionBlocks = sessions.map((item) =>
    [
      `Session: ${item.title}`,
      `Status: ${item.status}`,
      `Started: ${new Date(item.startedAt).toISOString()}`,
      item.endedAt ? `Ended: ${new Date(item.endedAt).toISOString()}` : null,
      `Participants: ${item.participantCount}`,
      item.summary ? `Summary: ${item.summary}` : null,
      item.actionItems?.length
        ? `Action items: ${item.actionItems.join(", ")}`
        : null,
      "",
    ]
      .filter(Boolean)
      .join("\n"),
  );

  return [header, ...sessionBlocks].join("\n------------------------------\n");
}

function stringifyExportValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.map((item) => stringifyExportValue(item)).join(" | ");
  }

  if (typeof value === "object") {
    return JSON.stringify(value);
  }

  return String(value);
}

function toCsv(rows: Array<Record<string, unknown>>): string {
  if (!rows.length) {
    return "";
  }

  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>()),
  );

  const escapeCell = (value: unknown) =>
    `"${stringifyExportValue(value).replace(/"/g, '""')}"`;

  return [
    headers.map(escapeCell).join(","),
    ...rows.map((row) =>
      headers.map((header) => escapeCell(row[header])).join(","),
    ),
  ].join("\n");
}

function differenceInMinutes(from: Date | string, to: Date | string) {
  return Math.max(
    0,
    Math.round((new Date(to).getTime() - new Date(from).getTime()) / 60000),
  );
}

function differenceInDays(
  from: Date | string | null | undefined,
  to = new Date(),
) {
  if (!from) {
    return null;
  }

  return Math.max(
    0,
    Math.floor(
      (to.getTime() - new Date(from).getTime()) / (1000 * 60 * 60 * 24),
    ),
  );
}

type MeetOpsItem = {
  id: string;
  type: string;
  priority: "critical" | "high" | "medium";
  title: string;
  summary: string;
  reasons: string[];
  actionLabel: string;
  room: {
    id: string;
    name: string;
    slug: string;
    status: string;
  };
};

type MeetSessionReadinessState = {
  session: {
    id: string;
    roomId: string;
    title: string;
    status: string;
    recordingEnabled: boolean;
    participantCount: number;
    startedAt: Date | string;
    endedAt: Date | string | null;
  };
  blockers: string[];
  warnings: string[];
  metrics: {
    activeParticipants: number;
    totalParticipants: number;
    durationMinutes: number;
    actionItemCount: number;
    hasSummary: boolean;
    hasRecordingUrl: boolean;
  };
};

async function getOwnedRoom(session: RequestSession, roomId: string) {
  const room = await db.meetRoom.findFirst({
    where: {
      id: roomId,
      tenantId: session.tenant.id,
    },
  });

  if (!room) {
    throw new Error("Meeting room not found.");
  }

  return room;
}

async function getActiveSession(session: RequestSession, roomId: string) {
  return db.meetSession.findFirst({
    where: {
      tenantId: session.tenant.id,
      roomId,
      status: "LIVE",
    },
    orderBy: { startedAt: "desc" },
  });
}

function buildStartSessionBlockers(room: {
  status: string;
  scheduledStartAt?: Date | string | null;
  scheduledEndAt?: Date | string | null;
}) {
  const blockers: string[] = [];

  if (room.status === "CANCELLED") {
    blockers.push("Cancelled rooms cannot start a live session.");
  }

  if (room.status === "COMPLETED") {
    blockers.push(
      "Completed rooms need to be moved out of completed status before starting a new session.",
    );
  }

  if (
    room.scheduledStartAt &&
    room.scheduledEndAt &&
    new Date(room.scheduledEndAt) <= new Date(room.scheduledStartAt)
  ) {
    blockers.push(
      "Scheduled end time must be after the start time before starting a session.",
    );
  }

  return blockers;
}

function buildMeetSessionReadiness(
  room: {
    id: string;
    name: string;
    status: string;
  },
  meetingSession: {
    id: string;
    title: string;
    status: string;
    recordingEnabled: boolean;
    recordingUrl?: string | null;
    participantCount?: number | null;
    summary?: string | null;
    actionItems?: string[] | null;
    startedAt: Date | string;
    endedAt?: Date | string | null;
  },
  participants: Array<{
    leftAt: Date | string | null;
  }>,
): MeetSessionReadinessState {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const totalParticipants =
    participants.length || Math.max(0, meetingSession.participantCount ?? 0);
  const activeParticipants = participants.filter((item) => !item.leftAt).length;
  const durationMinutes = differenceInMinutes(
    meetingSession.startedAt,
    meetingSession.endedAt ?? new Date(),
  );
  const actionItemCount =
    meetingSession.actionItems?.filter(Boolean).length ?? 0;
  const hasSummary = Boolean(meetingSession.summary?.trim());
  const hasRecordingUrl = Boolean(meetingSession.recordingUrl?.trim());

  if (
    meetingSession.status === "LIVE" &&
    totalParticipants > 0 &&
    !hasSummary
  ) {
    blockers.push(
      "Capture a session summary before closing a live session that already had participants.",
    );
  }

  if (
    meetingSession.status === "LIVE" &&
    totalParticipants > 0 &&
    actionItemCount === 0
  ) {
    warnings.push(
      "This meeting had participants but no action items are captured yet.",
    );
  }

  if (
    meetingSession.status === "LIVE" &&
    meetingSession.recordingEnabled &&
    !hasRecordingUrl
  ) {
    blockers.push(
      "Recording-enabled sessions need a recording URL before they can be closed.",
    );
  }

  if (meetingSession.status === "LIVE" && activeParticipants > 0) {
    warnings.push("Participants are still marked present in this session.");
  }

  if (
    meetingSession.status === "LIVE" &&
    durationMinutes >= 90 &&
    !hasSummary
  ) {
    warnings.push(
      "Long-running meetings should usually capture a summary before they are wrapped.",
    );
  }

  if (meetingSession.status === "LIVE" && room.status === "CANCELLED") {
    blockers.push(
      "The room is cancelled, so the live session should be corrected before closing flow continues.",
    );
  }

  if (
    meetingSession.status === "ENDED" &&
    meetingSession.recordingEnabled &&
    !hasRecordingUrl
  ) {
    warnings.push(
      "This completed session still has recording enabled but no recording URL.",
    );
  }

  if (
    meetingSession.status === "ENDED" &&
    totalParticipants > 0 &&
    !hasSummary
  ) {
    warnings.push("This completed session is missing its captured summary.");
  }

  return {
    session: {
      id: meetingSession.id,
      roomId: room.id,
      title: meetingSession.title,
      status: meetingSession.status,
      recordingEnabled: meetingSession.recordingEnabled,
      participantCount: totalParticipants,
      startedAt: meetingSession.startedAt,
      endedAt: meetingSession.endedAt ?? null,
    },
    blockers,
    warnings,
    metrics: {
      activeParticipants,
      totalParticipants,
      durationMinutes,
      actionItemCount,
      hasSummary,
      hasRecordingUrl,
    },
  };
}

async function createLiveSession(
  session: RequestSession,
  room: {
    id: string;
    name: string;
    description: string | null;
    recordingEnabled: boolean;
  },
  input: StartMeetSessionInput,
) {
  const created = await db.meetSession.create({
    data: {
      tenantId: session.tenant.id,
      roomId: room.id,
      hostUserId: session.user.id,
      title: input.title,
      agenda: input.agenda,
      status: "LIVE",
      recordingEnabled: input.recordingEnabled,
      summary: buildSessionSummary(room.name, 0, input.agenda),
    },
  });

  await db.meetRoom.update({
    where: { id: room.id },
    data: {
      status: "LIVE",
      aiSummary: created.summary,
    },
  });

  await prisma.auditLog.create({
    data: {
      tenantId: session.tenant.id,
      actorId: session.user.id,
      action: "meet.session.start",
      entityType: "meet_session",
      entityId: created.id,
      payload: JSON.stringify({
        roomId: room.id,
        title: created.title,
        recordingEnabled: created.recordingEnabled,
      }),
    },
  });

  await atmaIngestService.addCompanyKnowledge(session, {
    sourceModule: "meet",
    sourceRef: created.id,
    title: `Meeting session started: ${created.title}`,
    content: `Live session ${created.title} started for room ${room.name} with recording ${created.recordingEnabled ? "enabled" : "disabled"}.`,
    tags: [
      "meet",
      "session",
      created.recordingEnabled ? "recording" : "no-recording",
    ],
  });

  return created;
}

export const meetService = {
  async listRooms(session: RequestSession, query: ListMeetRoomsQueryInput) {
    const where = { tenantId: session.tenant.id };
    const [items, total] = await Promise.all([
      db.meetRoom.findMany({
        where,
        include: {
          participants: {
            orderBy: { joinedAt: "desc" },
            take: 10,
          },
          sessions: {
            include: {
              participants: {
                orderBy: { joinedAt: "desc" },
                take: 10,
              },
            },
            orderBy: [{ startedAt: "desc" }, { createdAt: "desc" }],
            take: 3,
          },
        },
        orderBy: [{ scheduledStartAt: "asc" }, { createdAt: "desc" }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      db.meetRoom.count({ where }),
    ]);

    return {
      items,
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        hasNextPage: query.page * query.pageSize < total,
      },
    };
  },

  async getSummary(session: RequestSession) {
    // ⚡ Bolt Optimization: Use native .count() instead of .findMany() to prevent OOM errors and reduce DB overhead.
    // Instead of loading all rooms, participants, and sessions into memory just to calculate their lengths,
    // we query the database for the exact aggregation counts, drastically improving the performance of the dashboard endpoint.
    const [
      totalRooms,
      liveRooms,
      totalParticipants,
      totalSessions,
      liveSessions,
      completedSessions,
      latestSessions,
      latestRoom,
    ] = await Promise.all([
      db.meetRoom.count({ where: { tenantId: session.tenant.id } }),
      db.meetRoom.count({
        where: { tenantId: session.tenant.id, status: "LIVE" },
      }),
      db.meetParticipant.count({ where: { tenantId: session.tenant.id } }),
      db.meetSession.count({ where: { tenantId: session.tenant.id } }),
      db.meetSession.count({
        where: { tenantId: session.tenant.id, status: "LIVE" },
      }),
      db.meetSession.count({
        where: { tenantId: session.tenant.id, status: "ENDED" },
      }),
      db.meetSession.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { startedAt: "desc" },
        take: 1,
      }),
      db.meetRoom.findFirst({
        where: { tenantId: session.tenant.id },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const latestSession = latestSessions[0] ?? null;

    return {
      totalRooms,
      totalParticipants,
      totalSessions,
      liveSessions,
      completedSessions,
      liveRooms,
      latestSession: latestSession
        ? {
            id: latestSession.id,
            roomId: latestSession.roomId,
            title: latestSession.title,
            status: latestSession.status,
            participantCount: latestSession.participantCount,
            startedAt: latestSession.startedAt,
            endedAt: latestSession.endedAt,
            summary: latestSession.summary,
          }
        : null,
      aiSummary:
        latestSession?.summary ??
        latestRoom?.aiSummary ??
        "StepUp Meet is ready for live sessions, participant tracking, and summary capture.",
    };
  },

  async exportSuite(session: RequestSession, query: ExportMeetSuiteQueryInput) {
    const where = {
      tenantId: session.tenant.id,
      ...(query.status ? { status: query.status } : {}),
    };

    const rooms = await db.meetRoom.findMany({
      where,
      include: {
        sessions: {
          include: {
            participants: true,
          },
          orderBy: [{ startedAt: "desc" }, { createdAt: "desc" }],
        },
        participants: true,
      },
      orderBy: [{ scheduledStartAt: "asc" }, { createdAt: "desc" }],
    });

    const summary = {
      generatedAt: new Date().toISOString(),
      tenantId: session.tenant.id,
      filters: {
        status: query.status ?? null,
      },
      totals: {
        rooms: rooms.length,
        sessions: rooms.reduce(
          (sum: number, room: any) => sum + room.sessions.length,
          0,
        ),
        liveRooms: rooms.filter((room: any) => room.status === "LIVE").length,
        participants: rooms.reduce(
          (sum: number, room: any) => sum + room.participants.length,
          0,
        ),
      },
    };

    const roomRows = rooms.map((room: any) => ({
      roomId: room.id,
      name: room.name,
      slug: room.slug,
      status: room.status,
      accessMode: room.accessMode,
      recordingEnabled: room.recordingEnabled,
      scheduledStartAt: room.scheduledStartAt,
      scheduledEndAt: room.scheduledEndAt,
      participantCount: room.participants.length,
      sessionCount: room.sessions.length,
      latestSessionTitle: room.sessions[0]?.title ?? "",
      latestSessionStatus: room.sessions[0]?.status ?? "",
      latestSummary: room.sessions[0]?.summary ?? room.aiSummary ?? "",
    }));

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "meet.suite.export",
        entityType: "meet_room",
        entityId: rooms[0]?.id ?? "meet-suite",
        payload: JSON.stringify({
          format: query.format,
          status: query.status ?? null,
          roomCount: rooms.length,
        }),
      },
    });

    if (query.format === "csv") {
      return {
        format: "csv" as const,
        filename: `meet-suite-${summary.generatedAt.slice(0, 10)}.csv`,
        content: toCsv(roomRows),
        summary,
      };
    }

    return {
      format: "json" as const,
      filename: `meet-suite-${summary.generatedAt.slice(0, 10)}.json`,
      content: JSON.stringify(
        {
          summary,
          rooms: rooms.map((room: any) => ({
            id: room.id,
            name: room.name,
            slug: room.slug,
            status: room.status,
            accessMode: room.accessMode,
            recordingEnabled: room.recordingEnabled,
            scheduledStartAt: room.scheduledStartAt,
            scheduledEndAt: room.scheduledEndAt,
            aiSummary: room.aiSummary,
            participantCount: room.participants.length,
            participants: room.participants.map((participant: any) => ({
              id: participant.id,
              userId: participant.userId,
              role: participant.role,
              joinedAt: participant.joinedAt,
              leftAt: participant.leftAt,
              isMuted: participant.isMuted,
              sessionId: participant.sessionId,
            })),
            sessions: room.sessions.map((item: any) => ({
              id: item.id,
              title: item.title,
              status: item.status,
              startedAt: item.startedAt,
              endedAt: item.endedAt,
              participantCount: item.participantCount,
              recordingEnabled: item.recordingEnabled,
              recordingUrl: item.recordingUrl,
              summary: item.summary,
              actionItems: item.actionItems ?? [],
            })),
          })),
        },
        null,
        2,
      ),
      summary,
    };
  },

  async createRoom(session: RequestSession, input: CreateMeetRoomInput) {
    const livekitRoomName = getLivekitRoomName(session.tenant.slug, input.slug);
    await ensureLivekitRoom(livekitRoomName);

    const created = await db.meetRoom.create({
      data: {
        tenantId: session.tenant.id,
        hostUserId: session.user.id,
        name: input.name,
        slug: input.slug,
        description: input.description,
        accessMode: input.accessMode,
        roomPassword: input.roomPassword,
        scheduledStartAt: input.scheduledStartAt
          ? new Date(input.scheduledStartAt)
          : undefined,
        scheduledEndAt: input.scheduledEndAt
          ? new Date(input.scheduledEndAt)
          : undefined,
        recordingEnabled: input.recordingEnabled,
        aiSummary: `ATMA will summarize the decisions and action items for ${input.name}.`,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "meet.room.create",
        entityType: "meet_room",
        entityId: created.id,
        payload: JSON.stringify({
          slug: created.slug,
          accessMode: created.accessMode,
        }),
      },
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "meet",
      sourceRef: created.id,
      title: `Meeting room scheduled: ${created.name}`,
      content: `Meeting room ${created.name} is scheduled with access mode ${created.accessMode}${created.scheduledStartAt ? ` starting at ${created.scheduledStartAt.toISOString()}` : ""}.`,
      tags: ["meet", created.accessMode.toLowerCase()],
    });

    return created;
  },

  async updateRoom(
    session: RequestSession,
    roomId: string,
    input: UpdateMeetRoomInput,
  ) {
    const room = await getOwnedRoom(session, roomId);

    const updated = await db.meetRoom.update({
      where: { id: room.id },
      data: {
        name: input.name ?? room.name,
        description:
          input.description === undefined
            ? room.description
            : input.description,
        accessMode: input.accessMode ?? room.accessMode,
        roomPassword:
          input.roomPassword === undefined
            ? room.roomPassword
            : input.roomPassword,
        scheduledStartAt:
          input.scheduledStartAt === undefined
            ? room.scheduledStartAt
            : input.scheduledStartAt
              ? new Date(input.scheduledStartAt)
              : null,
        scheduledEndAt:
          input.scheduledEndAt === undefined
            ? room.scheduledEndAt
            : input.scheduledEndAt
              ? new Date(input.scheduledEndAt)
              : null,
        recordingEnabled: input.recordingEnabled ?? room.recordingEnabled,
        status: input.status ?? room.status,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "meet.room.update",
        entityType: "meet_room",
        entityId: updated.id,
        payload: JSON.stringify({
          name: updated.name,
          accessMode: updated.accessMode,
          status: updated.status,
          recordingEnabled: updated.recordingEnabled,
        }),
      },
    });

    return updated;
  },
  async duplicateRoom(session: RequestSession, roomId: string) {
    const room = await getOwnedRoom(session, roomId);

    const duplicated = await db.meetRoom.create({
      data: {
        tenantId: session.tenant.id,
        hostUserId: session.user.id,
        name: `${room.name} copy`,
        slug: `${room.slug}-${Math.random().toString(36).slice(2, 8)}`,
        description: room.description,
        accessMode: room.accessMode,
        roomPassword: room.roomPassword,
        scheduledStartAt: room.scheduledStartAt,
        scheduledEndAt: room.scheduledEndAt,
        recordingEnabled: room.recordingEnabled,
        status: "SCHEDULED",
        aiSummary: room.aiSummary,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "meet.room.duplicate",
        entityType: "meet_room",
        entityId: duplicated.id,
        payload: JSON.stringify({ sourceRoomId: room.id }),
      },
    });

    return duplicated;
  },
  async deleteRoom(session: RequestSession, roomId: string) {
    const room = await getOwnedRoom(session, roomId);
    const liveSession = await getActiveSession(session, room.id);

    if (liveSession) {
      throw new Error("End the active live session before deleting this room.");
    }

    await db.meetParticipant.deleteMany({
      where: { tenantId: session.tenant.id, roomId: room.id },
    });
    await db.meetSession.deleteMany({
      where: { tenantId: session.tenant.id, roomId: room.id },
    });
    await db.meetRoom.delete({
      where: { id: room.id },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "meet.room.delete",
        entityType: "meet_room",
        entityId: room.id,
        payload: JSON.stringify({ name: room.name }),
      },
    });

    await deleteLivekitRoom(getLivekitRoomName(session.tenant.slug, room.slug));
  },

  async duplicateSession(
    session: RequestSession,
    roomId: string,
    sessionId: string,
  ) {
    const room = await getOwnedRoom(session, roomId);
    const existing = await db.meetSession.findFirst({
      where: {
        id: sessionId,
        tenantId: session.tenant.id,
        roomId: room.id,
      },
    });

    if (!existing) {
      throw new Error("Meeting session not found.");
    }

    const duplicated = await db.meetSession.create({
      data: {
        tenantId: session.tenant.id,
        roomId: room.id,
        hostUserId: session.user.id,
        title: `${existing.title} copy`,
        agenda: existing.agenda,
        status: "SCHEDULED",
        recordingEnabled: existing.recordingEnabled,
        summary: existing.summary,
        actionItems: existing.actionItems ?? [],
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "meet.session.duplicate",
        entityType: "meet_session",
        entityId: duplicated.id,
        payload: JSON.stringify({
          sourceSessionId: existing.id,
          roomId: room.id,
        }),
      },
    });

    return duplicated;
  },

  async deleteSession(
    session: RequestSession,
    roomId: string,
    sessionId: string,
  ) {
    const room = await getOwnedRoom(session, roomId);
    const existing = await db.meetSession.findFirst({
      where: {
        id: sessionId,
        tenantId: session.tenant.id,
        roomId: room.id,
      },
    });

    if (!existing) {
      throw new Error("Meeting session not found.");
    }

    if (existing.status === "LIVE") {
      throw new Error("End the live session before deleting it.");
    }

    await db.meetParticipant.deleteMany({
      where: { tenantId: session.tenant.id, sessionId: existing.id },
    });
    await db.meetSession.delete({
      where: { id: existing.id },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "meet.session.delete",
        entityType: "meet_session",
        entityId: existing.id,
        payload: JSON.stringify({ roomId: room.id, title: existing.title }),
      },
    });
  },

  async listRoomSessions(session: RequestSession, roomId: string) {
    const room = await getOwnedRoom(session, roomId);

    return db.meetSession.findMany({
      where: {
        tenantId: session.tenant.id,
        roomId: room.id,
      },
      include: {
        participants: {
          orderBy: { joinedAt: "desc" },
        },
      },
      orderBy: [{ startedAt: "desc" }, { createdAt: "desc" }],
    });
  },
  async getRoomReport(session: RequestSession, roomId: string) {
    const room = await getOwnedRoom(session, roomId);
    const [sessions, participants] = await Promise.all([
      db.meetSession.findMany({
        where: {
          tenantId: session.tenant.id,
          roomId: room.id,
        },
        include: {
          participants: true,
        },
        orderBy: [{ startedAt: "desc" }, { createdAt: "desc" }],
      }),
      db.meetParticipant.findMany({
        where: {
          tenantId: session.tenant.id,
          roomId: room.id,
        },
        orderBy: { joinedAt: "desc" },
      }),
    ]);

    const completedSessions = sessions.filter(
      (item: any) => item.status === "ENDED",
    );
    const totalMinutes = completedSessions.reduce(
      (total: number, item: any) => {
        if (!item.endedAt) {
          return total;
        }
        return (
          total +
          Math.max(
            0,
            Math.round(
              (new Date(item.endedAt).getTime() -
                new Date(item.startedAt).getTime()) /
                60000,
            ),
          )
        );
      },
      0,
    );

    const uniqueAttendees = Array.from(
      new Set(participants.map((item: any) => item.userId)),
    );
    const roleMix = participants.reduce(
      (accumulator: Record<string, number>, item: any) => {
        accumulator[item.role] = (accumulator[item.role] ?? 0) + 1;
        return accumulator;
      },
      {},
    );

    return {
      room: {
        id: room.id,
        name: room.name,
        slug: room.slug,
        status: room.status,
        accessMode: room.accessMode,
        recordingEnabled: room.recordingEnabled,
        scheduledStartAt: room.scheduledStartAt,
        scheduledEndAt: room.scheduledEndAt,
      },
      totals: {
        sessions: sessions.length,
        completedSessions: completedSessions.length,
        uniqueAttendees: uniqueAttendees.length,
        currentlyPresent: participants.filter((item: any) => !item.leftAt)
          .length,
        totalMinutes,
      },
      roleMix,
      recentSessions: sessions.slice(0, 5).map((item: any) => ({
        id: item.id,
        title: item.title,
        status: item.status,
        participantCount: item.participantCount,
        startedAt: item.startedAt,
        endedAt: item.endedAt,
        recordingEnabled: item.recordingEnabled,
        recordingUrl: item.recordingUrl,
        summary: item.summary,
      })),
      latestParticipants: participants.slice(0, 8),
    };
  },
  async getRoomReadiness(session: RequestSession, roomId: string) {
    const room = await getOwnedRoom(session, roomId);
    const [sessions, participants] = await Promise.all([
      db.meetSession.findMany({
        where: {
          tenantId: session.tenant.id,
          roomId: room.id,
        },
        include: {
          participants: true,
        },
        orderBy: [{ startedAt: "desc" }, { createdAt: "desc" }],
      }),
      db.meetParticipant.findMany({
        where: {
          tenantId: session.tenant.id,
          roomId: room.id,
        },
        orderBy: { joinedAt: "desc" },
      }),
    ]);

    const liveSession =
      sessions.find((item: any) => item.status === "LIVE") ?? null;
    const blockers: string[] = [];
    const warnings: string[] = [];

    if (room.status === "SCHEDULED" && !room.scheduledStartAt) {
      blockers.push("Scheduled rooms need a planned start time.");
    }

    if (
      room.scheduledStartAt &&
      room.scheduledEndAt &&
      new Date(room.scheduledEndAt) <= new Date(room.scheduledStartAt)
    ) {
      blockers.push("Scheduled end time must be after the start time.");
    }

    if (room.accessMode === "PRIVATE" && !room.roomPassword) {
      warnings.push(
        "Private rooms should usually have a room password or explicit controlled access.",
      );
    }

    if (
      room.recordingEnabled &&
      sessions.some(
        (item: any) => item.status === "ENDED" && !item.recordingUrl,
      )
    ) {
      warnings.push(
        "Recording is enabled, but one or more completed sessions still lack a recording URL.",
      );
    }

    if (liveSession && liveSession.participantCount === 0) {
      warnings.push(
        "The room is live, but no participants are currently tracked in the live session.",
      );
    }

    const lastSession = sessions[0] ?? null;

    return {
      room: {
        id: room.id,
        name: room.name,
        status: room.status,
        accessMode: room.accessMode,
        scheduledStartAt: room.scheduledStartAt,
        scheduledEndAt: room.scheduledEndAt,
        recordingEnabled: room.recordingEnabled,
      },
      blockers,
      warnings,
      metrics: {
        sessions: sessions.length,
        liveSessions: liveSession ? 1 : 0,
        totalParticipants: participants.length,
        currentlyPresent: participants.filter((item: any) => !item.leftAt)
          .length,
        missingRecordings: sessions.filter(
          (item: any) =>
            item.status === "ENDED" &&
            item.recordingEnabled &&
            !item.recordingUrl,
        ).length,
        lastSessionDays: differenceInDays(
          lastSession?.startedAt ?? lastSession?.createdAt ?? null,
        ),
      },
    };
  },
  async getSessionReadiness(
    session: RequestSession,
    roomId: string,
    sessionId: string,
  ) {
    const room = await getOwnedRoom(session, roomId);
    const meetingSession = await db.meetSession.findFirst({
      where: {
        id: sessionId,
        tenantId: session.tenant.id,
        roomId: room.id,
      },
    });

    if (!meetingSession) {
      throw new Error("Meeting session not found.");
    }

    const participants = await db.meetParticipant.findMany({
      where: {
        tenantId: session.tenant.id,
        sessionId: meetingSession.id,
      },
      orderBy: { joinedAt: "asc" },
    });

    return buildMeetSessionReadiness(room, meetingSession, participants);
  },
  async getOpsQueue(session: RequestSession, roomId?: string) {
    const rooms = await db.meetRoom.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(roomId ? { id: roomId } : {}),
      },
      include: {
        sessions: {
          include: {
            participants: true,
          },
          orderBy: [{ startedAt: "desc" }, { createdAt: "desc" }],
        },
        participants: true,
      },
      orderBy: [{ scheduledStartAt: "asc" }, { createdAt: "desc" }],
    });

    const now = new Date();
    const items = rooms.flatMap((room: any): MeetOpsItem[] => {
      const queue: MeetOpsItem[] = [];
      const liveSession =
        room.sessions.find((item: any) => item.status === "LIVE") ?? null;
      const endedWithoutRecording = room.sessions.filter(
        (item: any) =>
          item.status === "ENDED" &&
          item.recordingEnabled &&
          !item.recordingUrl,
      );

      if (
        room.status === "SCHEDULED" &&
        room.scheduledStartAt &&
        new Date(room.scheduledStartAt) < now &&
        room.sessions.length === 0
      ) {
        queue.push({
          id: `schedule-${room.id}`,
          type: "SCHEDULE",
          priority: "high",
          title: "Scheduled room missed its start window",
          summary: `${room.name} was scheduled to start but has no session yet.`,
          reasons: ["Start the session or reschedule the room."],
          actionLabel: "Review room",
          room: {
            id: room.id,
            name: room.name,
            slug: room.slug,
            status: room.status,
          },
        });
      }

      if (
        room.status === "LIVE" &&
        (!liveSession || liveSession.participantCount === 0)
      ) {
        queue.push({
          id: `live-${room.id}`,
          type: "LIVE_HEALTH",
          priority: "critical",
          title: "Live room has no active participant presence",
          summary: `${room.name} is marked live but participant tracking is empty.`,
          reasons: [
            "Join the room, verify the session, or close the room if the meeting ended.",
          ],
          actionLabel: "Inspect live room",
          room: {
            id: room.id,
            name: room.name,
            slug: room.slug,
            status: room.status,
          },
        });
      }

      if (endedWithoutRecording.length > 0) {
        queue.push({
          id: `recording-${room.id}`,
          type: "RECORDING",
          priority: "high",
          title: "Completed sessions are missing recording links",
          summary: `${room.name} has completed recordings that were never attached.`,
          reasons: endedWithoutRecording
            .slice(0, 3)
            .map((item: any) => `${item.title} ended without a recording URL.`),
          actionLabel: "Add recording",
          room: {
            id: room.id,
            name: room.name,
            slug: room.slug,
            status: room.status,
          },
        });
      }

      if (
        liveSession &&
        differenceInMinutes(liveSession.startedAt, now) >= 120
      ) {
        queue.push({
          id: `runtime-${room.id}`,
          type: "LONG_RUNNING",
          priority: "medium",
          title: "Live session has been running for a long time",
          summary: `${room.name} has a session that may need closure or recap handling.`,
          reasons: [
            `The live session has been running for ${differenceInMinutes(liveSession.startedAt, now)} minutes.`,
          ],
          actionLabel: "Close session",
          room: {
            id: room.id,
            name: room.name,
            slug: room.slug,
            status: room.status,
          },
        });
      }

      if (
        room.status === "SCHEDULED" &&
        room.accessMode === "PRIVATE" &&
        !room.roomPassword
      ) {
        queue.push({
          id: `access-${room.id}`,
          type: "ACCESS",
          priority: "medium",
          title: "Private room has no password",
          summary: `${room.name} is private but does not have a room password.`,
          reasons: [
            "Set a password or switch the room to the intended access mode.",
          ],
          actionLabel: "Update access",
          room: {
            id: room.id,
            name: room.name,
            slug: room.slug,
            status: room.status,
          },
        });
      }

      return queue;
    });

    const priorityRank: Record<MeetOpsItem["priority"], number> = {
      critical: 0,
      high: 1,
      medium: 2,
    };
    items.sort(
      (left: MeetOpsItem, right: MeetOpsItem) =>
        priorityRank[left.priority] - priorityRank[right.priority],
    );

    return {
      counts: {
        total: items.length,
        critical: items.filter(
          (item: MeetOpsItem) => item.priority === "critical",
        ).length,
        high: items.filter((item: MeetOpsItem) => item.priority === "high")
          .length,
        medium: items.filter((item: MeetOpsItem) => item.priority === "medium")
          .length,
      },
      items: items.slice(0, 20),
    };
  },
  async exportRoom(
    session: RequestSession,
    roomId: string,
    format: ExportMeetRoomQueryInput["format"],
  ) {
    const room = await getOwnedRoom(session, roomId);
    const [sessions, participants] = await Promise.all([
      db.meetSession.findMany({
        where: {
          tenantId: session.tenant.id,
          roomId: room.id,
        },
        include: {
          participants: true,
        },
        orderBy: [{ startedAt: "asc" }, { createdAt: "asc" }],
      }),
      db.meetParticipant.findMany({
        where: {
          tenantId: session.tenant.id,
          roomId: room.id,
        },
        orderBy: { joinedAt: "asc" },
      }),
    ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      tenantId: session.tenant.id,
      room,
      sessions,
      participants,
    };

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "meet.room.export",
        entityType: "meet_room",
        entityId: room.id,
        payload: JSON.stringify({
          roomId: room.id,
          sessionCount: sessions.length,
          participantCount: participants.length,
        }),
      },
    });

    return format === "json"
      ? JSON.stringify(payload, null, 2)
      : buildMeetTxtExport(room, sessions, participants);
  },

  async startSession(
    session: RequestSession,
    roomId: string,
    input: StartMeetSessionInput,
  ) {
    const room = await getOwnedRoom(session, roomId);
    const existingLive = await getActiveSession(session, room.id);

    if (existingLive) {
      return existingLive;
    }

    const blockers = buildStartSessionBlockers(room);
    if (blockers.length) {
      throw new Error(blockers[0]);
    }

    return createLiveSession(session, room, input);
  },

  async endSession(
    session: RequestSession,
    roomId: string,
    sessionId: string,
    input: EndMeetSessionInput,
  ) {
    const room = await getOwnedRoom(session, roomId);
    const meetingSession = await db.meetSession.findFirst({
      where: {
        id: sessionId,
        tenantId: session.tenant.id,
        roomId: room.id,
      },
    });

    if (!meetingSession) {
      throw new Error("Meeting session not found.");
    }

    const participantCount = await db.meetParticipant.count({
      where: {
        tenantId: session.tenant.id,
        sessionId: meetingSession.id,
      },
    });

    const summary = input.summary ?? meetingSession.summary ?? null;
    const actionItems = input.actionItems ?? meetingSession.actionItems ?? [];
    const recordingUrl = input.recordingUrl ?? meetingSession.recordingUrl;
    const readiness = buildMeetSessionReadiness(
      room,
      {
        ...meetingSession,
        summary,
        actionItems,
        recordingUrl,
        participantCount,
      },
      await db.meetParticipant.findMany({
        where: {
          tenantId: session.tenant.id,
          sessionId: meetingSession.id,
        },
      }),
    );

    if (readiness.blockers.length) {
      throw new Error(readiness.blockers[0]);
    }

    const ended = await db.meetSession.update({
      where: { id: meetingSession.id },
      data: {
        status: "ENDED",
        endedAt: new Date(),
        summary:
          summary ??
          buildSessionSummary(
            room.name,
            participantCount,
            meetingSession.agenda ?? undefined,
          ),
        recordingUrl,
        actionItems,
        participantCount,
      },
    });

    await db.meetParticipant.updateMany({
      where: {
        tenantId: session.tenant.id,
        sessionId: meetingSession.id,
        leftAt: null,
      },
      data: {
        leftAt: new Date(),
      },
    });

    await db.meetRoom.update({
      where: { id: room.id },
      data: {
        status: "COMPLETED",
        aiSummary: summary,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "meet.session.end",
        entityType: "meet_session",
        entityId: ended.id,
        payload: JSON.stringify({
          roomId: room.id,
          actionItems: input.actionItems ?? [],
        }),
      },
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "meet",
      sourceRef: ended.id,
      title: `Meeting summary captured: ${ended.title}`,
      content: summary,
      tags: ["meet", "summary", "action-items"],
    });

    await deleteLivekitRoom(getLivekitRoomName(session.tenant.slug, room.slug));

    return ended;
  },

  async joinRoom(
    session: RequestSession,
    roomId: string,
    input: JoinMeetRoomInput,
  ) {
    const room = await getOwnedRoom(session, roomId);
    const livekitRoomName = getLivekitRoomName(session.tenant.slug, room.slug);
    await ensureLivekitRoom(livekitRoomName);
    const activeSession =
      (await getActiveSession(session, room.id)) ??
      (await createLiveSession(session, room, {
        title: `${room.name} live session`,
        agenda: room.description ?? undefined,
        recordingEnabled: room.recordingEnabled,
      }));

    const participant = await db.meetParticipant.create({
      data: {
        tenantId: session.tenant.id,
        roomId: room.id,
        sessionId: activeSession.id,
        userId: session.user.id,
        role: input.role,
      },
    });

    const participantCount = await db.meetParticipant.count({
      where: {
        tenantId: session.tenant.id,
        sessionId: activeSession.id,
      },
    });

    await db.meetSession.update({
      where: { id: activeSession.id },
      data: {
        participantCount,
        summary:
          activeSession.summary ??
          buildSessionSummary(
            room.name,
            participantCount,
            activeSession.agenda ?? undefined,
          ),
      },
    });

    await db.meetRoom.update({
      where: { id: room.id },
      data: { status: "LIVE" },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "meet.room.join",
        entityType: "meet_participant",
        entityId: participant.id,
        payload: JSON.stringify({
          roomId: room.id,
          sessionId: activeSession.id,
          role: participant.role,
        }),
      },
    });

    await atmaIngestService.addPersonalMemory(session, {
      source: "CHAT",
      title: `Joined meeting: ${room.name}`,
      content: `You joined meeting room ${room.name} as ${participant.role} in session ${activeSession.title}.`,
      tags: ["meet", participant.role.toLowerCase(), "session"],
    });

    return {
      room,
      session: activeSession,
      participant,
      joinUrl: `/workspace/meet?room=${room.slug}`,
      livekitRoomName,
      participantCount,
      livekit: await generateLivekitToken({
        identity: session.user.id,
        name: session.user.fullName,
        roomName: livekitRoomName,
        metadata: JSON.stringify({
          tenantId: session.tenant.id,
          roomId: room.id,
          sessionId: activeSession.id,
          role: participant.role,
        }),
        ...getParticipantPermissions(participant.role),
      }),
    };
  },

  async generateToken(
    session: RequestSession,
    roomId: string,
    input: GenerateMeetTokenInput,
  ) {
    const room = await getOwnedRoom(session, roomId);
    const livekitRoomName = getLivekitRoomName(session.tenant.slug, room.slug);
    await ensureLivekitRoom(livekitRoomName);

    return generateLivekitToken({
      identity: session.user.id,
      name: input.participantName ?? session.user.fullName,
      roomName: livekitRoomName,
      metadata: JSON.stringify({
        tenantId: session.tenant.id,
        roomId: room.id,
        role: input.role,
      }),
      ...getParticipantPermissions(input.role),
    });
  },

  async updateParticipant(
    session: RequestSession,
    roomId: string,
    participantId: string,
    input: UpdateMeetParticipantInput,
  ) {
    const room = await getOwnedRoom(session, roomId);
    const participant = await db.meetParticipant.findFirst({
      where: {
        id: participantId,
        tenantId: session.tenant.id,
        roomId: room.id,
      },
    });

    if (!participant) {
      throw new Error("Meeting participant not found.");
    }

    const updated = await db.meetParticipant.update({
      where: { id: participant.id },
      data: {
        isMuted: input.isMuted ?? participant.isMuted,
        role: input.role ?? participant.role,
        leftAt: input.leftAt ? new Date(input.leftAt) : participant.leftAt,
      },
    });

    if (participant.sessionId) {
      const participantCount = await db.meetParticipant.count({
        where: {
          tenantId: session.tenant.id,
          sessionId: participant.sessionId,
          leftAt: null,
        },
      });

      await db.meetSession.update({
        where: { id: participant.sessionId },
        data: {
          participantCount,
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "meet.participant.update",
        entityType: "meet_participant",
        entityId: updated.id,
        payload: JSON.stringify({
          roomId: room.id,
          role: updated.role,
          isMuted: updated.isMuted,
          leftAt: updated.leftAt,
        }),
      },
    });

    return updated;
  },

  async getLivekitConfig(session: RequestSession, roomId: string) {
    const room = await getOwnedRoom(session, roomId);
    const livekitRoomName = getLivekitRoomName(session.tenant.slug, room.slug);
    await ensureLivekitRoom(livekitRoomName);

    const tokenResult = await generateLivekitToken({
      identity: session.user.id,
      name: session.user.fullName,
      roomName: livekitRoomName,
      metadata: JSON.stringify({
        tenantId: session.tenant.id,
        roomId: room.id,
      }),
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    return {
      url: tokenResult.url ?? "",
      token: tokenResult.token ?? "",
    };
  },

  async startRecording(
    session: RequestSession,
    roomId: string,
    sessionId: string,
    input: StartRecordingInput,
  ) {
    await getOwnedRoom(session, roomId);
    const meetingSession = await db.meetSession.findFirst({
      where: { id: sessionId, tenantId: session.tenant.id, roomId },
    });

    if (!meetingSession) {
      throw new Error("Meeting session not found.");
    }

    const key = getStoreKey(session.tenant.id, roomId, sessionId);
    const existing = recordingsStore.get(key) ?? [];
    const active = existing.find((r) => r.status === "RUNNING");

    if (active) {
      throw new Error("A recording is already in progress for this session.");
    }

    const recording: MeetRecording = {
      id: crypto.randomUUID(),
      tenantId: session.tenant.id,
      roomId,
      sessionId,
      startedAt: new Date(),
      status: "RUNNING",
      url: input.url,
    };

    existing.push(recording);
    recordingsStore.set(key, existing);

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "meet.recording.start",
        entityType: "meet_session",
        entityId: sessionId,
        payload: JSON.stringify({ recordingId: recording.id }),
      },
    });

    return recording;
  },

  async stopRecording(
    session: RequestSession,
    roomId: string,
    sessionId: string,
    input: StopRecordingInput,
  ) {
    await getOwnedRoom(session, roomId);
    const meetingSession = await db.meetSession.findFirst({
      where: { id: sessionId, tenantId: session.tenant.id, roomId },
    });

    if (!meetingSession) {
      throw new Error("Meeting session not found.");
    }

    const key = getStoreKey(session.tenant.id, roomId, sessionId);
    const existing = recordingsStore.get(key) ?? [];
    const active = existing.find((r) => r.status === "RUNNING");

    if (!active) {
      throw new Error("No active recording found for this session.");
    }

    active.status = "STOPPED";
    active.stoppedAt = new Date();
    if (input.url) {
      active.url = input.url;
    }

    recordingsStore.set(key, existing);

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "meet.recording.stop",
        entityType: "meet_session",
        entityId: sessionId,
        payload: JSON.stringify({ recordingId: active.id }),
      },
    });

    return active;
  },

  async listRecordings(
    session: RequestSession,
    roomId: string,
    sessionId: string,
  ) {
    await getOwnedRoom(session, roomId);
    const key = getStoreKey(session.tenant.id, roomId, sessionId);
    return recordingsStore.get(key) ?? [];
  },

  async appendTranscript(
    session: RequestSession,
    roomId: string,
    sessionId: string,
    input: AppendTranscriptInput,
  ) {
    await getOwnedRoom(session, roomId);
    const meetingSession = await db.meetSession.findFirst({
      where: { id: sessionId, tenantId: session.tenant.id, roomId },
    });

    if (!meetingSession) {
      throw new Error("Meeting session not found.");
    }

    const key = getStoreKey(session.tenant.id, roomId, sessionId);
    const existing = transcriptsStore.get(key) ?? [];
    const segments = input.segments.map((segment) => ({
      speaker: segment.speaker,
      text: segment.text,
      timestamp: segment.timestamp ?? new Date().toISOString(),
      createdAt: new Date(),
    }));

    existing.push(...segments);
    transcriptsStore.set(key, existing);

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "meet.transcript.append",
        entityType: "meet_session",
        entityId: sessionId,
        payload: JSON.stringify({ segmentCount: segments.length }),
      },
    });

    return { appended: segments.length, total: existing.length };
  },

  async listTranscripts(
    session: RequestSession,
    roomId: string,
    sessionId: string,
  ) {
    await getOwnedRoom(session, roomId);
    const key = getStoreKey(session.tenant.id, roomId, sessionId);
    return transcriptsStore.get(key) ?? [];
  },

  async kickParticipant(
    session: RequestSession,
    roomId: string,
    participantId: string,
    _input: KickParticipantInput,
  ) {
    const room = await getOwnedRoom(session, roomId);
    const participant = await db.meetParticipant.findFirst({
      where: {
        id: participantId,
        tenantId: session.tenant.id,
        roomId: room.id,
      },
    });

    if (!participant) {
      throw new Error("Meeting participant not found.");
    }

    const updated = await db.meetParticipant.update({
      where: { id: participant.id },
      data: { leftAt: new Date() },
    });

    if (participant.sessionId) {
      const participantCount = await db.meetParticipant.count({
        where: {
          tenantId: session.tenant.id,
          sessionId: participant.sessionId,
          leftAt: null,
        },
      });

      await db.meetSession.update({
        where: { id: participant.sessionId },
        data: { participantCount },
      });
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "meet.participant.kick",
        entityType: "meet_participant",
        entityId: updated.id,
        payload: JSON.stringify({
          roomId: room.id,
          sessionId: participant.sessionId,
        }),
      },
    });

    return updated;
  },

  async updateScreenShare(
    session: RequestSession,
    roomId: string,
    participantId: string,
    enabled: boolean,
  ) {
    const room = await getOwnedRoom(session, roomId);
    const participant = await db.meetParticipant.findFirst({
      where: {
        id: participantId,
        tenantId: session.tenant.id,
        roomId: room.id,
      },
    });

    if (!participant) {
      throw new Error("Meeting participant not found.");
    }

    const key = `${session.tenant.id}:${roomId}:${participantId}`;
    participantScreenShare.set(key, enabled);

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "meet.participant.screenShare",
        entityType: "meet_participant",
        entityId: participantId,
        payload: JSON.stringify({ enabled }),
      },
    });

    return { participantId, screenSharingEnabled: enabled };
  },

  async getScreenShareState(
    session: RequestSession,
    roomId: string,
    participantId: string,
  ) {
    await getOwnedRoom(session, roomId);
    const key = `${session.tenant.id}:${roomId}:${participantId}`;
    return {
      participantId,
      screenSharingEnabled: participantScreenShare.get(key) ?? false,
    };
  },

  async setWebinarMode(
    session: RequestSession,
    roomId: string,
    input: UpdateWebinarModeInput,
  ) {
    const room = await getOwnedRoom(session, roomId);
    roomWebinarMode.set(room.id, input.enabled);

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "meet.room.webinarMode",
        entityType: "meet_room",
        entityId: room.id,
        payload: JSON.stringify({ enabled: input.enabled }),
      },
    });

    return { roomId: room.id, webinarMode: input.enabled };
  },

  async getWebinarMode(session: RequestSession, roomId: string) {
    const room = await getOwnedRoom(session, roomId);
    return {
      roomId: room.id,
      webinarMode: roomWebinarMode.get(room.id) ?? false,
    };
  },
};
