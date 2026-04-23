import { AccessToken, RoomServiceClient, type VideoGrant } from "livekit-server-sdk";
import { env } from "../config/env";

function isConfigured() {
  return Boolean(env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET);
}

export function getLivekitRoomName(tenantSlug: string, roomSlug: string) {
  return `${tenantSlug}-${roomSlug}`
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 120);
}

function getRoomServiceClient() {
  if (!isConfigured()) {
    return null;
  }

  return new RoomServiceClient(env.LIVEKIT_URL, env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET);
}

export async function ensureLivekitRoom(roomName: string, maxParticipants?: number) {
  const client = getRoomServiceClient();

  if (!client) {
    return { enabled: false as const, roomName };
  }

  try {
    await client.createRoom({
      name: roomName,
      maxParticipants: maxParticipants && maxParticipants > 0 ? maxParticipants : undefined
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!message.toLowerCase().includes("already exists")) {
      throw error;
    }
  }

  return { enabled: true as const, roomName };
}

export async function deleteLivekitRoom(roomName: string) {
  const client = getRoomServiceClient();

  if (!client) {
    return false;
  }

  try {
    await client.deleteRoom(roomName);
    return true;
  } catch {
    return false;
  }
}

export async function generateLivekitToken(input: {
  identity: string;
  name: string;
  roomName: string;
  canPublish?: boolean;
  canSubscribe?: boolean;
  canPublishData?: boolean;
  metadata?: string;
}) {
  if (!isConfigured()) {
    return {
      enabled: false as const,
      url: null,
      token: null,
      roomName: input.roomName
    };
  }

  const grant: VideoGrant = {
    room: input.roomName,
    roomJoin: true,
    canPublish: input.canPublish ?? true,
    canSubscribe: input.canSubscribe ?? true,
    canPublishData: input.canPublishData ?? true
  };

  const token = new AccessToken(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET, {
    identity: input.identity,
    name: input.name,
    metadata: input.metadata
  });

  token.addGrant(grant);

  return {
    enabled: true as const,
    url: env.LIVEKIT_URL,
    token: await token.toJwt(),
    roomName: input.roomName
  };
}
