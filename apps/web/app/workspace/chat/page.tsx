"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { apiBase, authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";
import { getAppSocket } from "../../../lib/socket";

type ChatRoom = {
  id: string;
  name: string | null;
  type: string;
  chatMode: string;
  description: string | null;
  backupEnabled: boolean;
  backupProvider: string | null;
  backupTarget: string | null;
  encryptionMode: string;
  communitySpaceId: string | null;
  memberCount: number;
  members: string[];
  lastMessageAt: string | null;
  lastMessage: {
    id: string;
    content: string;
    createdAt: string;
  } | null;
};

type ChatMessage = {
  id: string;
  senderId: string;
  content: string;
  type: string;
  createdAt: string;
  readBy?: string[];
  reactions?: Record<string, string[]>;
  roomId?: string;
};

type ChatContact = {
  id: string;
  fullName: string;
  email: string;
  role: string;
  lastLoginAt: string | null;
};

type ChatCommunity = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  mode: string;
  isPublic: boolean;
  memberCount: number;
};

type ChatSummary = {
  totalRooms: number;
  directRooms: number;
  teamRooms: number;
  communityRooms: number;
  unreadMessages: number;
};

type ChatRoomReport = {
  room: {
    id: string;
    name: string | null;
    type: string;
    chatMode: string;
    backupEnabled: boolean;
    backupProvider: string | null;
    encryptionMode: string;
  };
  totals: {
    messages: number;
    contributors: number;
    reads: number;
    reactions: number;
    unreadMessages: number;
  };
  topContributors: Array<{ senderId: string; count: number }>;
  latestActivityAt: string | null;
};

type ChatSuiteReport = {
  totals: {
    rooms: number;
    directRooms: number;
    teamRooms: number;
    communityRooms: number;
    messages: number;
    unreadMessages: number;
    backupsEnabled: number;
    linkedCommunities: number;
  };
  modeMix: Record<string, number>;
  typeMix: Record<string, number>;
  encryptionMix: Record<string, number>;
  topContributors: Array<{ senderId: string; count: number }>;
  recentRooms: Array<{
    id: string;
    name: string | null;
    type: string;
    chatMode: string;
    backupEnabled: boolean;
    backupProvider: string | null;
    encryptionMode: string;
    memberCount: number;
    lastMessageAt: string | null;
  }>;
  linkedCommunities: Array<{
    id: string;
    name: string;
    memberCount: number;
    isPublic: boolean;
  }>;
};

type ChatOpsQueue = {
  totals: {
    items: number;
    critical: number;
    high: number;
    unreadBacklogRooms: number;
    readinessBlockedRooms: number;
  };
  items: Array<{
    roomId: string;
    roomName: string;
    chatMode: string;
    type: string;
    memberCount: number;
    unreadBacklogCount: number;
    staleUnreadCount: number;
    blockerCount: number;
    reasons: string[];
    latestActivityAt: string | null;
    priority: "critical" | "high" | "medium";
  }>;
};

type ChatSuiteExportResponse = {
  format: "json" | "csv";
  filename: string;
  content: string;
};

type PaginatedResult<T> = {
  items: T[];
  meta: {
    page: number;
    pageSize: number;
    total?: number;
    hasNextPage: boolean;
  };
};

const roomModes = [
  { id: "TEAM", label: "Team room" },
  { id: "DIRECT", label: "Direct chat" },
  { id: "COMMUNITY", label: "Community room" }
] as const;

const roomTypes = ["DM", "GROUP", "CHANNEL"] as const;
const backupProviders = ["GOOGLE_DRIVE", "LOCAL_EXPORT", "NONE"] as const;
const encryptionModes = ["E2E_READY", "E2E_ENFORCED", "WORKSPACE_ONLY"] as const;
const messageReactions = ["👍", "❤️", "🎉", "💡"] as const;

export default function WorkspaceChatPage() {
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [contacts, setContacts] = useState<ChatContact[]>([]);
  const [communities, setCommunities] = useState<ChatCommunity[]>([]);
  const [summary, setSummary] = useState<ChatSummary | null>(null);
  const [roomReport, setRoomReport] = useState<ChatRoomReport | null>(null);
  const [suiteReport, setSuiteReport] = useState<ChatSuiteReport | null>(null);
  const [opsQueue, setOpsQueue] = useState<ChatOpsQueue | null>(null);
  const [roomId, setRoomId] = useState("");
  const [chatMode, setChatMode] = useState<string>("TEAM");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [selectedCommunityId, setSelectedCommunityId] = useState("");
  const [roomPage, setRoomPage] = useState(1);
  const [messagePage, setMessagePage] = useState(1);
  const [roomHasNextPage, setRoomHasNextPage] = useState(false);
  const [messageHasNextPage, setMessageHasNextPage] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingReactionKey, setPendingReactionKey] = useState<string | null>(null);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [onlineCount, setOnlineCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ChatMessage[]>([]);
  const [searching, setSearching] = useState(false);
  const [replyToMessageId, setReplyToMessageId] = useState<string | null>(null);
  const [publicKeys, setPublicKeys] = useState<Array<{ userId: string; publicKey: string; uploadedAt: string }>>([]);

  const activeRoom = useMemo(
    () => rooms.find((room) => room.id === roomId) ?? rooms[0] ?? null,
    [roomId, rooms]
  );

  const filteredRooms = useMemo(
    () => rooms.filter((room) => room.chatMode === chatMode),
    [chatMode, rooms]
  );

  async function loadChat(nextRoomId?: string) {
    const token = getAuthToken();
    if (!token) {
      setError("Sign in first to open StepUp Chat.");
      return;
    }

    setError(null);

    try {
      const [roomsResult, contactsResult, communitiesResult, summaryResult, suiteReportResult, opsQueueResult] = await Promise.all([
        authorizedRequest<PaginatedResult<ChatRoom>>(`/api/v1/chat/rooms?page=${roomPage}&pageSize=25`, token),
        authorizedRequest<ChatContact[]>("/api/v1/chat/contacts", token),
        authorizedRequest<ChatCommunity[]>("/api/v1/chat/communities", token),
        authorizedRequest<ChatSummary>("/api/v1/chat/summary", token),
        authorizedRequest<ChatSuiteReport>("/api/v1/chat/report", token),
        authorizedRequest<ChatOpsQueue>("/api/v1/chat/ops-queue?limit=12", token)
      ]);

      setRooms(roomsResult.items);
      setRoomHasNextPage(roomsResult.meta.hasNextPage);
      setContacts(contactsResult);
      setCommunities(communitiesResult);
      setSummary(summaryResult);
      setSuiteReport(suiteReportResult);
      setOpsQueue(opsQueueResult);

      const active =
        nextRoomId ||
        (roomId && roomsResult.items.some((room) => room.id === roomId) ? roomId : "") ||
        roomsResult.items[0]?.id ||
        "";
      setRoomId(active);

      if (active) {
        const messagesResult = await authorizedRequest<PaginatedResult<ChatMessage>>(
          `/api/v1/chat/rooms/${active}/messages?page=${messagePage}&pageSize=50`,
          token
        );
        setMessages(messagesResult.items);
        setMessageHasNextPage(messagesResult.meta.hasNextPage);
      } else {
        setMessages([]);
        setMessageHasNextPage(false);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load StepUp Chat.");
    }
  }

  useEffect(() => {
    void loadChat();
  }, [roomPage, messagePage]);

  useEffect(() => {
    if (!activeRoom) {
      setMessages([]);
      return;
    }

    const roomId = activeRoom.id;
    const token = getAuthToken();
    if (!token) {
      return;
    }

    const authToken: string = token;
    async function loadMessages() {
      try {
        const messageResult = await authorizedRequest<PaginatedResult<ChatMessage>>(
          `/api/v1/chat/rooms/${roomId}/messages?page=${messagePage}&pageSize=50`,
          authToken
        );
        setMessages(messageResult.items);
        setMessageHasNextPage(messageResult.meta.hasNextPage);
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "Unable to load chat messages.");
      }
    }

    void loadMessages();
  }, [activeRoom?.id, messagePage]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeRoom) {
      setRoomReport(null);
      return;
    }

    void authorizedRequest<ChatRoomReport>(`/api/v1/chat/rooms/${activeRoom.id}/report`, token)
      .then(setRoomReport)
      .catch(() => setRoomReport(null));
  }, [activeRoom?.id]);

  useEffect(() => {
    const socket = getAppSocket();
    if (!socket) {
      return;
    }

    if (activeRoom?.id) {
      socket.emit("chat:join", { roomId: activeRoom.id });
    }

    const handleChatMessage = (payload: { roomId?: string; message?: ChatMessage; mutation?: string }) => {
      const incomingMessage = payload.message;

      if (!activeRoom?.id || payload.roomId !== activeRoom.id || !incomingMessage) {
        void loadChat(activeRoom?.id);
        return;
      }

      if (payload.mutation === "reaction") {
        setMessages((current) => current.map((item) => (item.id === incomingMessage.id ? incomingMessage : item)));
        return;
      }

      setMessages((current) => {
        if (current.some((item) => item.id === incomingMessage.id)) {
          return current.map((item) => (item.id === incomingMessage.id ? incomingMessage : item));
        }

        return [...current, incomingMessage];
      });
    };

    const handleRead = (payload: { roomId?: string; messageId?: string; readBy?: string[] }) => {
      if (!activeRoom?.id || payload.roomId !== activeRoom.id || !payload.messageId) {
        return;
      }

      setMessages((current) =>
        current.map((item) =>
          item.id === payload.messageId ? { ...item, readBy: payload.readBy ?? item.readBy } : item
        )
      );
    };

    const handleTyping = (payload: { roomId?: string; fullName?: string; state?: string }) => {
      if (!activeRoom?.id || payload.roomId !== activeRoom.id || !payload.fullName) {
        return;
      }

      setTypingUsers((current) =>
        payload.state === "start"
          ? Array.from(new Set([...current, payload.fullName!]))
          : current.filter((name) => name !== payload.fullName)
      );
    };

    const handlePresence = (payload: { tenantOnlineCount?: number }) => {
      setOnlineCount(payload.tenantOnlineCount ?? 0);
    };

    socket.on("chat:message", handleChatMessage);
    socket.on("chat:read", handleRead);
    socket.on("chat:typing", handleTyping);
    socket.on("chat:presence", handlePresence);

    return () => {
      if (activeRoom?.id) {
        socket.emit("chat:leave", { roomId: activeRoom.id });
      }
      socket.off("chat:message", handleChatMessage);
      socket.off("chat:read", handleRead);
      socket.off("chat:typing", handleTyping);
      socket.off("chat:presence", handlePresence);
    };
  }, [activeRoom?.id]);

  useEffect(() => {
    const fallbackRoom = filteredRooms[0]?.id ?? "";
    if (!activeRoom || activeRoom.chatMode !== chatMode) {
      setRoomId(fallbackRoom);
      setMessagePage(1);
    }

    if (chatMode !== "DIRECT") {
      setSelectedMembers([]);
    }

    if (chatMode !== "COMMUNITY") {
      setSelectedCommunityId("");
    }
  }, [chatMode, filteredRooms.length]);

  function toggleMember(memberId: string) {
    setSelectedMembers((current) =>
      current.includes(memberId) ? current.filter((item) => item !== memberId) : [...current, memberId]
    );
  }

  function opsReasonLabel(reason: string) {
    switch (reason) {
      case "direct_room_member_mismatch":
        return "Direct room has wrong member count";
      case "community_link_missing":
        return "Community link missing";
      case "backup_configuration_incomplete":
        return "Backup setup incomplete";
      case "stale_unread_messages":
        return "Stale unread messages";
      case "unread_backlog":
        return "Unread backlog";
      case "room_empty":
        return "Empty room";
      default:
        return reason;
    }
  }

  async function createRoom(fd: FormData) {
    const token = getAuthToken();
    if (!token) return;

    const selectedMode = String(fd.get("chatMode") ?? chatMode);
    const type =
      selectedMode === "DIRECT"
        ? "DM"
        : selectedMode === "COMMUNITY"
          ? "CHANNEL"
          : String(fd.get("type") ?? "GROUP");
    const roomMembers = selectedMode === "DIRECT" ? selectedMembers : [];
    const roomName =
      selectedMode === "DIRECT"
        ? undefined
        : String(fd.get("name") ?? "").trim() || undefined;

    setMessage("Creating chat room...");

    try {
      const created = await authorizedRequest<ChatRoom>("/api/v1/chat/rooms", token, {
        method: "POST",
        body: JSON.stringify({
          name: roomName,
          type,
          chatMode: selectedMode,
          description: String(fd.get("description") ?? "").trim() || undefined,
          members: roomMembers,
          backupEnabled: fd.get("backupEnabled") === "on",
          backupProvider: String(fd.get("backupProvider") ?? "").trim() || undefined,
          backupTarget: String(fd.get("backupTarget") ?? "").trim() || undefined,
          encryptionMode: String(fd.get("encryptionMode") ?? "E2E_READY"),
          communitySpaceId:
            selectedMode === "COMMUNITY"
              ? String(fd.get("communitySpaceId") ?? "").trim() || undefined
              : undefined
        })
      });

      setMessage("Chat room created.");
      setSelectedMembers([]);
      setSelectedCommunityId("");
      await loadChat(created.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create chat room.");
    }
  }

  async function updateRoom(fd: FormData) {
    const token = getAuthToken();
    if (!token || !activeRoom) return;

    setMessage("Updating room settings...");

    try {
      await authorizedRequest(`/api/v1/chat/rooms/${activeRoom.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({
          name: String(fd.get("name") ?? "").trim() || undefined,
          description: String(fd.get("description") ?? "").trim() || undefined,
          backupEnabled: fd.get("backupEnabled") === "on",
          backupProvider: String(fd.get("backupProvider") ?? "").trim() || undefined,
          backupTarget: String(fd.get("backupTarget") ?? "").trim() || undefined,
          encryptionMode: String(fd.get("encryptionMode") ?? activeRoom.encryptionMode),
          members: fd
            .getAll("roomMembers")
            .map((value) => String(value).trim())
            .filter(Boolean)
        })
      });

      setMessage("Room settings updated.");
      await loadChat(activeRoom.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update room settings.");
    }
  }

  async function duplicateRoom() {
    const token = getAuthToken();
    if (!token || !activeRoom) return;

    setMessage("Duplicating room...");
    try {
      const duplicated = await authorizedRequest<ChatRoom>(`/api/v1/chat/rooms/${activeRoom.id}/duplicate`, token, {
        method: "POST"
      });
      setMessage("Room duplicated.");
      await loadChat(duplicated.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to duplicate room.");
    }
  }

  async function leaveRoom() {
    const token = getAuthToken();
    if (!token || !activeRoom) return;

    setMessage("Leaving room...");
    try {
      await authorizedRequest(`/api/v1/chat/rooms/${activeRoom.id}/leave`, token, {
        method: "POST"
      });
      setMessage("You left the room.");
      setRoomReport(null);
      await loadChat();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to leave room.");
    }
  }

  async function deleteRoom() {
    const token = getAuthToken();
    if (!token || !activeRoom) return;

    setMessage("Deleting room...");
    try {
      await authorizedRequest(`/api/v1/chat/rooms/${activeRoom.id}`, token, {
        method: "DELETE"
      });
      setMessage("Room deleted.");
      setRoomReport(null);
      await loadChat();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to delete room.");
    }
  }

  async function sendMessage(fd: FormData) {
    const token = getAuthToken();
    if (!token || !activeRoom) return;

    setMessage("Sending message...");

    try {
      await authorizedRequest("/api/v1/chat/messages", token, {
        method: "POST",
        body: JSON.stringify({
          roomId: activeRoom.id,
          content: String(fd.get("content") ?? "").trim(),
          type: "TEXT"
        })
      });

      setMessage("Message sent.");
      await loadChat(activeRoom.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to send message.");
    }
  }

  function handleComposerInput() {
    const socket = getAppSocket();
    if (!socket || !activeRoom) {
      return;
    }

    socket.emit("chat:typing:start", { roomId: activeRoom.id });
    window.setTimeout(() => {
      socket.emit("chat:typing:stop", { roomId: activeRoom.id });
    }, 1200);
  }

  async function markLatestRead() {
    const token = getAuthToken();
    const latest = messages[messages.length - 1];
    if (!token || !latest) return;

    setMessage("Updating read state...");

    try {
      await authorizedRequest("/api/v1/chat/messages/read", token, {
        method: "POST",
        body: JSON.stringify({
          messageId: latest.id
        })
      });

      setMessage("Latest message marked as read.");
      await loadChat(activeRoom?.id);
    } catch (requestError) {
      setMessage(
        requestError instanceof Error ? requestError.message : "Unable to update read state."
      );
    }
  }

  async function reactToMessage(messageId: string, emoji: string) {
    const token = getAuthToken();
    if (!token) return;
    const reactionKey = `${messageId}:${emoji}`;
    setPendingReactionKey(reactionKey);

    try {
      const updated = await authorizedRequest<ChatMessage>("/api/v1/chat/messages/react", token, {
        method: "POST",
        body: JSON.stringify({
          messageId,
          emoji
        })
      });
      setMessages((current) => current.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)));
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update reaction.");
    } finally {
      setPendingReactionKey(null);
    }
  }

  async function exportRoom(format: "json" | "txt") {
    const token = getAuthToken();
    if (!token || !activeRoom) return;

    setMessage("Preparing room export...");

    try {
      const response = await fetch(`${apiBase}/api/v1/chat/rooms/${activeRoom.id}/export?format=${format}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { message?: string } | null;
        throw new Error(payload?.message ?? "Unable to export room.");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${(activeRoom.name ?? activeRoom.id).replace(/\s+/g, "-").toLowerCase()}-chat-export.${format}`;
      link.click();
      URL.revokeObjectURL(url);
      setMessage("Room export downloaded.");
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to export room.");
    }
  }

  async function exportSuite(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Preparing chat suite export...");

    try {
      const result = await authorizedRequest<ChatSuiteExportResponse>(`/api/v1/chat/export?format=${format}`, token);
      const blob = new Blob([result.content], {
        type: result.format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = result.filename;
      link.click();
      URL.revokeObjectURL(url);
      setMessage("Chat suite export downloaded.");
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to export chat suite.");
    }
  }

  async function searchMessages() {
    const token = getAuthToken();
    if (!token || !searchQuery.trim()) return;

    setSearching(true);
    setMessage("Searching messages...");

    try {
      const result = await authorizedRequest<PaginatedResult<ChatMessage>>(
        `/api/v1/chat/messages/search?q=${encodeURIComponent(searchQuery.trim())}&page=1&pageSize=25`,
        token
      );
      setSearchResults(result.items);
      setMessage(`Found ${result.meta.total ?? result.items.length} results.`);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to search messages.");
    } finally {
      setSearching(false);
    }
  }

  async function sendReply(content: string) {
    const token = getAuthToken();
    if (!token || !activeRoom || !replyToMessageId) return;

    setMessage("Sending reply...");

    try {
      await authorizedRequest("/api/v1/chat/messages/reply", token, {
        method: "POST",
        body: JSON.stringify({
          roomId: activeRoom.id,
          parentMessageId: replyToMessageId,
          content
        })
      });

      setMessage("Reply sent.");
      setReplyToMessageId(null);
      await loadChat(activeRoom.id);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to send reply.");
    }
  }

  async function moderateMember(userId: string, action: "ban" | "unban" | "mute" | "unmute") {
    const token = getAuthToken();
    if (!token || !activeRoom) return;

    setMessage(`Applying ${action}...`);

    try {
      await authorizedRequest(`/api/v1/chat/rooms/${activeRoom.id}/moderate`, token, {
        method: "POST",
        body: JSON.stringify({ roomId: activeRoom.id, userId, action })
      });

      setMessage(`Member ${action} applied.`);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : `Unable to ${action} member.`);
    }
  }

  async function reportMessage(messageId: string, reason: string) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Reporting message...");

    try {
      await authorizedRequest(`/api/v1/chat/messages/${messageId}/report`, token, {
        method: "POST",
        body: JSON.stringify({ reason })
      });

      setMessage("Message reported.");
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to report message.");
    }
  }

  async function uploadPublicKey(publicKey: string) {
    const token = getAuthToken();
    if (!token || !activeRoom) return;

    setMessage("Uploading public key...");

    try {
      await authorizedRequest(`/api/v1/chat/rooms/${activeRoom.id}/public-key`, token, {
        method: "POST",
        body: JSON.stringify({ publicKey })
      });

      setMessage("Public key uploaded.");
      await loadPublicKeys();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to upload public key.");
    }
  }

  async function loadPublicKeys() {
    const token = getAuthToken();
    if (!token || !activeRoom) return;

    try {
      const result = await authorizedRequest<{ keys: Array<{ userId: string; publicKey: string; uploadedAt: string }> }>(
        `/api/v1/chat/rooms/${activeRoom.id}/public-key`,
        token
      );
      setPublicKeys(result.keys);
    } catch {
      setPublicKeys([]);
    }
  }

  useEffect(() => {
    if (activeRoom) {
      void loadPublicKeys();
    } else {
      setPublicKeys([]);
    }
  }, [activeRoom?.id]);

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Chat</div>
          <h1>Run direct chats, team rooms, and community channels from one tenant-scoped workspace.</h1>
          <p>
            This foundation slice now supports one-to-one chat, internal team collaboration, community-linked
            channels, Google Drive-compatible backup metadata, contacts, and room-level encryption posture.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">
              Workspace
            </Link>
            <Link className="button button-secondary" href="/workspace/space">
              Open StepUp Space
            </Link>
            <button className="button button-secondary" type="button" onClick={() => void exportSuite("json")}>
              Export suite JSON
            </button>
            <button className="button button-secondary" type="button" onClick={() => void exportSuite("csv")}>
              Export suite CSV
            </button>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <Image
            src="/assets/generated/Enterprise_mail_and_chat_dashboard_a58c529c81.jpeg"
            alt="StepUp Chat"
            width={960}
            height={720}
          />
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Chat overview</h2>
          <div className="workspace-metrics">
            <div><strong>Rooms</strong><p>{summary?.totalRooms ?? 0}</p></div>
            <div><strong>Direct</strong><p>{summary?.directRooms ?? 0}</p></div>
            <div><strong>Team</strong><p>{summary?.teamRooms ?? 0}</p></div>
            <div><strong>Unread</strong><p>{summary?.unreadMessages ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Online now</strong>
                <p>Live tenant presence</p>
              </div>
              <span>{onlineCount}</span>
            </div>
          </div>
          {opsQueue ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Ops items</strong><p>{opsQueue.totals.items}</p></div>
                <div><strong>Critical</strong><p>{opsQueue.totals.critical}</p></div>
                <div><strong>High</strong><p>{opsQueue.totals.high}</p></div>
                <div><strong>Unread backlog</strong><p>{opsQueue.totals.unreadBacklogRooms}</p></div>
                <div><strong>Blocked rooms</strong><p>{opsQueue.totals.readinessBlockedRooms}</p></div>
              </div>
              <div className="workspace-list">
                {opsQueue.items.length ? opsQueue.items.map((item) => (
                  <div className="workspace-list-item" key={item.roomId}>
                    <div>
                      <strong>{item.roomName}</strong>
                      <p>{item.chatMode} | {item.priority.toUpperCase()} priority</p>
                      <p>
                        {item.memberCount} members | {item.unreadBacklogCount} unread | {item.staleUnreadCount} stale unread
                      </p>
                      <p>{item.reasons.map(opsReasonLabel).join(", ")}</p>
                      {item.latestActivityAt ? <p>Latest activity: {new Date(item.latestActivityAt).toLocaleString()}</p> : null}
                    </div>
                    <div className="build-inline-actions">
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() => {
                          setChatMode(item.chatMode);
                          setRoomId(item.roomId);
                          setMessagePage(1);
                        }}
                      >
                        Open room
                      </button>
                    </div>
                  </div>
                )) : <p className="muted">No chat ops issues are waiting right now.</p>}
              </div>
            </>
          ) : null}
          {suiteReport ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Messages</strong><p>{suiteReport.totals.messages}</p></div>
                <div><strong>Backup ready</strong><p>{suiteReport.totals.backupsEnabled}</p></div>
                <div><strong>Linked communities</strong><p>{suiteReport.totals.linkedCommunities}</p></div>
                <div><strong>Modes</strong><p>{Object.keys(suiteReport.modeMix).length}</p></div>
              </div>
              <div className="workspace-list">
                {Object.entries(suiteReport.encryptionMix).map(([mode, count]) => (
                  <div className="workspace-list-item" key={mode}>
                    <div>
                      <strong>{mode}</strong>
                      <p>Encryption posture mix</p>
                    </div>
                    <span>{count}</span>
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Modes</div>
          <h2>Choose chat mode</h2>
          <div className="workspace-list">
            {roomModes.map((mode) => (
              <button
                key={mode.id}
                type="button"
                className={`workspace-list-item workspace-list-button${chatMode === mode.id ? " is-active" : ""}`}
                onClick={() => setChatMode(mode.id)}
              >
                <div>
                  <strong>{mode.label}</strong>
                  <p>{mode.id}</p>
                </div>
                <span>{rooms.filter((room) => room.chatMode === mode.id).length}</span>
              </button>
            ))}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Contacts</div>
          <h2>People in this workspace</h2>
          <div className="workspace-list voice-stack-list">
            {contacts.length ? contacts.map((contact) => (
              <label className="workspace-list-item chat-contact-row" key={contact.id}>
                <div>
                  <strong>{contact.fullName}</strong>
                  <p>{contact.email}</p>
                  <p>{contact.role}</p>
                </div>
                <input
                  type="checkbox"
                  checked={selectedMembers.includes(contact.id)}
                  disabled={chatMode !== "DIRECT"}
                  onChange={() => toggleMember(contact.id)}
                />
              </label>
            )) : <p className="muted">No contacts yet.</p>}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Create room</div>
          <h2>Launch direct, team, or community chat</h2>
          <form className="auth-form workspace-form" action={(fd) => void createRoom(fd)}>
            <label className="field">
              <span>Mode</span>
              <select name="chatMode" value={chatMode} onChange={(event) => setChatMode(event.target.value)}>
                {roomModes.map((mode) => <option key={mode.id} value={mode.id}>{mode.label}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Room name</span>
              <input
                name="name"
                placeholder={chatMode === "DIRECT" ? "Auto from selected contact" : "Ops coordination"}
                disabled={chatMode === "DIRECT"}
              />
            </label>
            <label className="field">
              <span>Type</span>
              <select name="type" defaultValue={chatMode === "COMMUNITY" ? "CHANNEL" : "GROUP"} disabled={chatMode !== "TEAM"}>
                {roomTypes.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Description</span>
              <textarea name="description" rows={3} placeholder="Purpose, scope, or moderation notes." />
            </label>
            <label className="field">
              <span>Community link</span>
              <select
                name="communitySpaceId"
                value={selectedCommunityId}
                onChange={(event) => setSelectedCommunityId(event.target.value)}
                disabled={chatMode !== "COMMUNITY"}
              >
                <option value="">None</option>
                {communities.map((community) => <option key={community.id} value={community.id}>{community.name}</option>)}
              </select>
            </label>
            <label className="field checkbox-row">
              <input name="backupEnabled" type="checkbox" />
              <span>Enable backup metadata for export compatibility</span>
            </label>
            <label className="field">
              <span>Backup provider</span>
              <select name="backupProvider" defaultValue="GOOGLE_DRIVE">
                {backupProviders.map((provider) => <option key={provider} value={provider}>{provider}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Backup target</span>
              <input name="backupTarget" placeholder="drive://stepup-chat/exports or local archive folder" />
            </label>
            <label className="field">
              <span>Encryption mode</span>
              <select name="encryptionMode" defaultValue="E2E_READY">
                {encryptionModes.map((mode) => <option key={mode} value={mode}>{mode}</option>)}
              </select>
            </label>
            {chatMode === "DIRECT" ? (
              <p className="muted">Select exactly one contact above to create a direct chat foundation.</p>
            ) : null}
            {chatMode === "COMMUNITY" ? (
              <div className="workspace-list">
                {communities.length ? communities.map((community) => (
                  <div className="workspace-list-item" key={community.id}>
                    <div>
                      <strong>{community.name}</strong>
                      <p>{community.description ?? community.slug}</p>
                    </div>
                    <span>{community.memberCount} members</span>
                  </div>
                )) : <p className="muted">No StepUp Space communities yet.</p>}
              </div>
            ) : null}
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">
              Create chat room
            </button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Rooms</div>
          <h2>{chatMode === "DIRECT" ? "Direct chats" : chatMode === "COMMUNITY" ? "Community channels" : "Team rooms"}</h2>
          <div className="workspace-list">
            {filteredRooms.length ? filteredRooms.map((room) => (
              <button
                key={room.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeRoom?.id === room.id ? " is-active" : ""}`}
                onClick={() => {
                  setRoomId(room.id);
                  setMessagePage(1);
                }}
              >
                <div>
                  <strong>{room.name ?? room.type}</strong>
                  <p>{room.description ?? room.type}</p>
                  <p>{room.backupEnabled ? `${room.backupProvider ?? "Backup"} enabled` : "No backup yet"}</p>
                </div>
                <span>{room.encryptionMode}</span>
              </button>
            )) : <p className="muted">No rooms in this mode yet.</p>}
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" disabled={roomPage <= 1} onClick={() => setRoomPage((current) => Math.max(1, current - 1))}>
              Previous rooms
            </button>
            <button className="button button-secondary" type="button" disabled={!roomHasNextPage} onClick={() => setRoomPage((current) => current + 1)}>
              Next rooms
            </button>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Compose</div>
          <h2>Send message</h2>
          <form className="auth-form workspace-form" action={(fd) => void sendMessage(fd)}>
            <label className="field">
              <span>Message</span>
              <textarea name="content" rows={4} placeholder="Type your message." required onChange={handleComposerInput} />
            </label>
            <button className="button button-primary" type="submit" disabled={!activeRoom}>
              Send
            </button>
            <button className="button button-secondary" type="button" onClick={() => void markLatestRead()} disabled={!activeRoom || !messages.length}>
              Mark latest read
            </button>
            <button className="button button-secondary" type="button" onClick={() => void exportRoom("json")} disabled={!activeRoom}>
              Export room JSON
            </button>
          </form>
          {activeRoom ? (
            <div className="stack-list">
              <div className="stack-item">
                <strong>Mode</strong>
                <p>{activeRoom.chatMode} | {activeRoom.type}</p>
              </div>
              <div className="stack-item">
                <strong>Backup</strong>
                <p>
                  {activeRoom.backupEnabled
                    ? `${activeRoom.backupProvider ?? "Configured"} -> ${activeRoom.backupTarget ?? "Target pending"}`
                    : "Disabled"}
                </p>
              </div>
              <div className="stack-item">
                <strong>Encryption</strong>
                <p>{activeRoom.encryptionMode}</p>
              </div>
              <div className="stack-item">
                <strong>Participants</strong>
                <p>{activeRoom.memberCount} members in this room.</p>
              </div>
            </div>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Room settings</div>
          <h2>{activeRoom?.name ?? "Choose a room"}</h2>
          {roomReport ? (
            <div className="workspace-metrics">
              <div><strong>Messages</strong><p>{roomReport.totals.messages}</p></div>
              <div><strong>Contributors</strong><p>{roomReport.totals.contributors}</p></div>
              <div><strong>Reads</strong><p>{roomReport.totals.reads}</p></div>
              <div><strong>Reactions</strong><p>{roomReport.totals.reactions}</p></div>
            </div>
          ) : null}
          {activeRoom ? (
            <>
              <form className="auth-form workspace-form" action={(fd) => void updateRoom(fd)}>
                <label className="field">
                  <span>Name</span>
                  <input name="name" defaultValue={activeRoom.name ?? ""} />
                </label>
                <label className="field">
                  <span>Description</span>
                  <textarea name="description" rows={3} defaultValue={activeRoom.description ?? ""} />
                </label>
                <label className="field checkbox-row">
                  <input name="backupEnabled" type="checkbox" defaultChecked={activeRoom.backupEnabled} />
                  <span>Enable backup metadata</span>
                </label>
                <label className="field">
                  <span>Backup provider</span>
                  <select name="backupProvider" defaultValue={activeRoom.backupProvider ?? "GOOGLE_DRIVE"}>
                    {backupProviders.map((provider) => <option key={provider} value={provider}>{provider}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span>Backup target</span>
                  <input name="backupTarget" defaultValue={activeRoom.backupTarget ?? ""} />
                </label>
                <label className="field">
                  <span>Encryption mode</span>
                  <select name="encryptionMode" defaultValue={activeRoom.encryptionMode}>
                    {encryptionModes.map((mode) => <option key={mode} value={mode}>{mode}</option>)}
                  </select>
                </label>
                <label className="field">
                  <span>Members</span>
                  <div className="workspace-list">
                    {contacts.map((contact) => (
                      <label className="workspace-list-item chat-contact-row" key={`room-member-${contact.id}`}>
                        <div>
                          <strong>{contact.fullName}</strong>
                          <p>{contact.email}</p>
                        </div>
                        <input
                          type="checkbox"
                          name="roomMembers"
                          value={contact.id}
                          defaultChecked={activeRoom.members.includes(contact.id)}
                        />
                      </label>
                    ))}
                  </div>
                </label>
                <button className="button button-secondary" type="submit">
                  Update room settings
                </button>
              </form>
              <div className="hero-actions">
                <button className="button button-secondary" type="button" onClick={() => void exportRoom("json")}>
                  Export JSON
                </button>
                <button className="button button-secondary" type="button" onClick={() => void exportRoom("txt")}>
                  Export TXT
                </button>
                <button className="button button-secondary" type="button" onClick={() => void duplicateRoom()}>
                  Duplicate room
                </button>
                <button className="button button-secondary" type="button" onClick={() => void leaveRoom()}>
                  Leave room
                </button>
                <button className="button button-secondary" type="button" onClick={() => void deleteRoom()}>
                  Delete room
                </button>
              </div>
              {roomReport?.topContributors.length ? (
                <div className="workspace-list">
                  {roomReport.topContributors.map((item) => (
                    <div className="workspace-list-item" key={item.senderId}>
                      <div>
                        <strong>{item.senderId}</strong>
                        <p>Top contributor</p>
                      </div>
                      <span>{item.count} messages</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </>
          ) : <p className="muted">Select a room to manage backup and encryption metadata.</p>}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Conversation</div>
          <h2>Messages</h2>
          <div className="workspace-list chat-message-list">
            {typingUsers.length ? (
              <div className="workspace-list-item">
                <div>
                  <strong>Typing</strong>
                  <p>{typingUsers.join(", ")} typing...</p>
                </div>
              </div>
            ) : null}
            {messages.length ? messages.map((item) => (
              <div key={item.id} className="workspace-list-item">
                <div>
                  <strong>{item.type}</strong>
                  <p>{item.content}</p>
                  <p>Sender: {item.senderId}</p>
                  <p>Read by: {item.readBy?.length ?? 0}</p>
                  <div className="hero-actions">
                    {messageReactions.map((emoji) => {
                      const reactionKey = `${item.id}:${emoji}`;
                      return (
                        <button
                          key={emoji}
                          className="button button-secondary"
                          type="button"
                          disabled={pendingReactionKey === reactionKey}
                          onClick={() => void reactToMessage(item.id, emoji)}
                        >
                          {pendingReactionKey === reactionKey ? "..." : emoji} {item.reactions?.[emoji]?.length ?? 0}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <span>{new Date(item.createdAt).toLocaleTimeString()}</span>
              </div>
            )) : <p className="muted">No messages yet.</p>}
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" disabled={messagePage <= 1} onClick={() => setMessagePage((current) => Math.max(1, current - 1))}>
              Previous messages
            </button>
            <button className="button button-secondary" type="button" disabled={!messageHasNextPage} onClick={() => setMessagePage((current) => current + 1)}>
              Next messages
            </button>
          </div>
          {error ? <p className="form-error">{error}</p> : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Search</div>
          <h2>Search messages</h2>
          <div className="auth-form workspace-form">
            <label className="field">
              <span>Query</span>
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search across rooms..."
              />
            </label>
            <button className="button button-secondary" type="button" disabled={searching} onClick={() => void searchMessages()}>
              {searching ? "Searching..." : "Search"}
            </button>
          </div>
          <div className="workspace-list">
            {searchResults.length ? searchResults.map((item) => (
              <div className="workspace-list-item" key={item.id}>
                <div>
                  <strong>{item.type}</strong>
                  <p>{item.content}</p>
                  <p>Sender: {item.senderId}</p>
                </div>
                <span>{new Date(item.createdAt).toLocaleTimeString()}</span>
              </div>
            )) : <p className="muted">{searching ? "Searching..." : "No search results yet."}</p>}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Threaded reply</div>
          <h2>Reply to a message</h2>
          {replyToMessageId ? (
            <form className="auth-form workspace-form" action={(fd) => void sendReply(String(fd.get("content") ?? "").trim())}>
              <p className="muted">Replying to message: {replyToMessageId}</p>
              <label className="field"><span>Reply</span><textarea name="content" rows={3} placeholder="Write your reply..." required /></label>
              <button className="button button-primary" type="submit">Send reply</button>
              <button className="button button-secondary" type="button" onClick={() => setReplyToMessageId(null)}>Cancel</button>
            </form>
          ) : (
            <p className="muted">Click a message ID to reply. (Use the moderation panel to set reply target.)</p>
          )}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Moderation</div>
          <h2>Room moderation</h2>
          {activeRoom ? (
            <>
              <div className="workspace-list">
                {contacts.filter((c) => activeRoom.members.includes(c.id)).map((contact) => (
                  <div className="workspace-list-item" key={contact.id}>
                    <div>
                      <strong>{contact.fullName}</strong>
                      <p>{contact.email}</p>
                    </div>
                    <div className="hero-actions">
                      <button className="button button-secondary" type="button" onClick={() => void moderateMember(contact.id, "mute")}>Mute</button>
                      <button className="button button-secondary" type="button" onClick={() => void moderateMember(contact.id, "unmute")}>Unmute</button>
                      <button className="button button-secondary" type="button" onClick={() => void moderateMember(contact.id, "ban")}>Ban</button>
                      <button className="button button-secondary" type="button" onClick={() => void moderateMember(contact.id, "unban")}>Unban</button>
                      <button className="button button-secondary" type="button" onClick={() => setReplyToMessageId(messages.find((m) => m.senderId === contact.id)?.id ?? "")}>
                        Set reply target
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="auth-form workspace-form">
                <label className="field"><span>Report message ID</span><input id="report-message-id" placeholder="Message ID to report" /></label>
                <label className="field"><span>Reason</span><textarea id="report-reason" rows={2} placeholder="Spam, harassment, etc." /></label>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => {
                    const msgId = (document.getElementById("report-message-id") as HTMLInputElement)?.value ?? "";
                    const reason = (document.getElementById("report-reason") as HTMLTextAreaElement)?.value ?? "";
                    if (msgId && reason) void reportMessage(msgId, reason);
                  }}
                >
                  Report message
                </button>
              </div>
            </>
          ) : (
            <p className="muted">Select a room to manage moderation.</p>
          )}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">E2E Encryption</div>
          <h2>Signal-style key exchange</h2>
          {activeRoom ? (
            <>
              <form
                className="auth-form workspace-form"
                action={(fd) => void uploadPublicKey(String(fd.get("publicKey") ?? "").trim())}
              >
                <label className="field">
                  <span>Your public key</span>
                  <textarea name="publicKey" rows={4} placeholder="Paste your base64-encoded public key..." required />
                </label>
                <button className="button button-secondary" type="submit">Upload public key</button>
              </form>
              <div className="workspace-list">
                <p className="muted">Keys in this room: {publicKeys.length}</p>
                {publicKeys.map((k) => (
                  <div className="workspace-list-item" key={k.userId}>
                    <div>
                      <strong>{k.userId}</strong>
                      <p>Uploaded at: {new Date(k.uploadedAt).toLocaleString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="muted">Select a room to manage encryption keys.</p>
          )}
        </article>
      </section>
    </SiteFrame>
  );
}
