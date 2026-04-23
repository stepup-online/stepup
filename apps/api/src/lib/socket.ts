import type { Server as HttpServer } from "node:http";
import { Server as SocketIOServer } from "socket.io";
import { authService } from "../modules/auth/auth.service";
import { prisma } from "./prisma";

const db = prisma as any;

let io: SocketIOServer | null = null;
const onlineUsers = new Map<string, Set<string>>();

function tenantRoom(tenantId: string) {
  return `tenant:${tenantId}`;
}

function userRoom(userId: string) {
  return `user:${userId}`;
}

function chatRoomKey(roomId: string) {
  return `chat:${roomId}`;
}

function getOnlineCount(tenantId: string) {
  return onlineUsers.get(tenantId)?.size ?? 0;
}

export function initializeSocket(server: HttpServer, origins: string[]) {
  if (io) {
    return io;
  }

  io = new SocketIOServer(server, {
    cors: {
      origin: origins,
      credentials: true
    }
  });

  io.use(async (socket, next) => {
    try {
      const token =
        (typeof socket.handshake.auth?.token === "string" ? socket.handshake.auth.token : null) ??
        (typeof socket.handshake.query?.token === "string" ? socket.handshake.query.token : null);

      if (!token) {
        return next(new Error("Realtime token required."));
      }

      const session = await authService.getSessionFromToken(token);
      socket.data.session = session;
      next();
    } catch (error) {
      next(error instanceof Error ? error : new Error("Invalid realtime session."));
    }
  });

  io.on("connection", (socket) => {
    const session = socket.data.session as Awaited<ReturnType<typeof authService.getSessionFromToken>>;

    socket.join(tenantRoom(session.tenant.id));
    socket.join(userRoom(session.user.id));

    const tenantUsers = onlineUsers.get(session.tenant.id) ?? new Set<string>();
    tenantUsers.add(session.user.id);
    onlineUsers.set(session.tenant.id, tenantUsers);

    io?.to(tenantRoom(session.tenant.id)).emit("chat:presence", {
      userId: session.user.id,
      status: "online",
      tenantOnlineCount: getOnlineCount(session.tenant.id)
    });

    socket.on("chat:join", async (payload: { roomId?: string }) => {
      const roomId = typeof payload?.roomId === "string" ? payload.roomId : "";

      if (!roomId) {
        return;
      }

      const room = await db.chatRoomEntity.findFirst({
        where: {
          id: roomId,
          tenantId: session.tenant.id
        }
      });

      if (!room) {
        return;
      }

      const members = Array.isArray(room.members)
        ? room.members.filter((member: unknown): member is string => typeof member === "string")
        : [];

      if (!members.includes(session.user.id)) {
        return;
      }

      socket.join(chatRoomKey(roomId));
    });

    socket.on("chat:leave", (payload: { roomId?: string }) => {
      const roomId = typeof payload?.roomId === "string" ? payload.roomId : "";

      if (!roomId) {
        return;
      }

      socket.leave(chatRoomKey(roomId));
    });

    socket.on("chat:typing:start", (payload: { roomId?: string }) => {
      const roomId = typeof payload?.roomId === "string" ? payload.roomId : "";
      if (!roomId) {
        return;
      }

      socket.to(chatRoomKey(roomId)).emit("chat:typing", {
        roomId,
        userId: session.user.id,
        fullName: session.user.fullName,
        state: "start"
      });
    });

    socket.on("chat:typing:stop", (payload: { roomId?: string }) => {
      const roomId = typeof payload?.roomId === "string" ? payload.roomId : "";
      if (!roomId) {
        return;
      }

      socket.to(chatRoomKey(roomId)).emit("chat:typing", {
        roomId,
        userId: session.user.id,
        fullName: session.user.fullName,
        state: "stop"
      });
    });

    socket.on("disconnect", () => {
      const tenantOnline = onlineUsers.get(session.tenant.id);
      tenantOnline?.delete(session.user.id);
      if (tenantOnline && tenantOnline.size === 0) {
        onlineUsers.delete(session.tenant.id);
      }

      io?.to(tenantRoom(session.tenant.id)).emit("chat:presence", {
        userId: session.user.id,
        status: "offline",
        tenantOnlineCount: getOnlineCount(session.tenant.id)
      });
    });
  });

  return io;
}

export function emitTenantSocketEvent(tenantId: string, event: string, payload: Record<string, unknown>) {
  io?.to(tenantRoom(tenantId)).emit(event, payload);
}

export function emitUserSocketEvent(userId: string, event: string, payload: Record<string, unknown>) {
  io?.to(userRoom(userId)).emit(event, payload);
}

export function emitChatSocketEvent(roomId: string, event: string, payload: Record<string, unknown>) {
  io?.to(chatRoomKey(roomId)).emit(event, payload);
}

export function getSocketStatus() {
  return {
    enabled: Boolean(io),
    connectedTenants: onlineUsers.size
  };
}
