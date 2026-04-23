"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { apiBase, authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type MeetParticipant = {
  id: string;
  userId: string;
  role: string;
  joinedAt: string;
  leftAt: string | null;
  isMuted: boolean;
  sessionId: string | null;
};

type MeetSession = {
  id: string;
  title: string;
  agenda: string | null;
  summary: string | null;
  status: string;
  recordingEnabled: boolean;
  recordingUrl: string | null;
  startedAt: string;
  endedAt: string | null;
  participantCount: number;
  actionItems: string[] | null;
  participants: MeetParticipant[];
};

type MeetRoom = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  accessMode: string;
  scheduledStartAt: string | null;
  scheduledEndAt: string | null;
  status: string;
  recordingEnabled: boolean;
  aiSummary: string | null;
  participants: MeetParticipant[];
  sessions: MeetSession[];
};

type LivekitJoinToken = {
  enabled: boolean;
  url: string | null;
  token: string | null;
  roomName: string;
};

type MeetSummary = {
  totalRooms: number;
  totalParticipants: number;
  totalSessions: number;
  liveSessions: number;
  completedSessions: number;
  liveRooms: number;
  latestSession: {
    id: string;
    roomId: string;
    title: string;
    status: string;
    participantCount: number;
    startedAt: string;
    endedAt: string | null;
    summary: string | null;
  } | null;
  aiSummary: string;
};

type MeetRoomReport = {
  room: {
    id: string;
    name: string;
    slug: string;
    status: string;
    accessMode: string;
    recordingEnabled: boolean;
    scheduledStartAt: string | null;
    scheduledEndAt: string | null;
  };
  totals: {
    sessions: number;
    completedSessions: number;
    uniqueAttendees: number;
    currentlyPresent: number;
    totalMinutes: number;
  };
  roleMix: Record<string, number>;
  recentSessions: Array<{
    id: string;
    title: string;
    status: string;
    participantCount: number;
    startedAt: string;
    endedAt: string | null;
    recordingEnabled: boolean;
    recordingUrl: string | null;
    summary: string | null;
  }>;
  latestParticipants: MeetParticipant[];
};

type MeetSuiteExportResponse = {
  format: "json" | "csv";
  filename: string;
  content: string;
  summary: {
    generatedAt: string;
    tenantId: string;
    filters: {
      status: string | null;
    };
    totals: {
      rooms: number;
      sessions: number;
      liveRooms: number;
      participants: number;
    };
  };
};

type MeetRoomReadiness = {
  room: {
    id: string;
    name: string;
    status: string;
    accessMode: string;
    scheduledStartAt: string | null;
    scheduledEndAt: string | null;
    recordingEnabled: boolean;
  };
  blockers: string[];
  warnings: string[];
  metrics: {
    sessions: number;
    liveSessions: number;
    totalParticipants: number;
    currentlyPresent: number;
    missingRecordings: number;
    lastSessionDays: number | null;
  };
};

type MeetSessionReadiness = {
  session: {
    id: string;
    roomId: string;
    title: string;
    status: string;
    recordingEnabled: boolean;
    participantCount: number;
    startedAt: string;
    endedAt: string | null;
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

type MeetOpsQueue = {
  counts: {
    total: number;
    critical: number;
    high: number;
    medium: number;
  };
  items: Array<{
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
  }>;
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

const meetHero = "/assets/generated/Highend_browser_video_meeting_interface_for_enterp_1b1eec9c7a.jpeg";

function toIsoValue(value: string | null) {
  if (!value) {
    return "";
  }

  return new Date(value).toISOString().slice(0, 16);
}

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

export default function WorkspaceMeetPage() {
  const [rooms, setRooms] = useState<MeetRoom[]>([]);
  const [summary, setSummary] = useState<MeetSummary | null>(null);
  const [roomReport, setRoomReport] = useState<MeetRoomReport | null>(null);
  const [roomReadiness, setRoomReadiness] = useState<MeetRoomReadiness | null>(null);
  const [sessionReadiness, setSessionReadiness] = useState<Record<string, MeetSessionReadiness>>({});
  const [opsQueue, setOpsQueue] = useState<MeetOpsQueue>({
    counts: { total: 0, critical: 0, high: 0, medium: 0 },
    items: []
  });
  const [message, setMessage] = useState<string | null>(null);
  const [joinMessage, setJoinMessage] = useState<string | null>(null);
  const [joinToken, setJoinToken] = useState<LivekitJoinToken | null>(null);
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);
  const [roomMessage, setRoomMessage] = useState<string | null>(null);
  const [activeRoomId, setActiveRoomId] = useState("");
  const [roomPage, setRoomPage] = useState(1);
  const [roomHasNextPage, setRoomHasNextPage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [recordings, setRecordings] = useState<Array<{ id: string; status: string; url?: string; startedAt: Date }>>([]);
  const [transcripts, setTranscripts] = useState<Array<{ speaker: string; text: string; timestamp?: string }>>([]);
  const [webinarMode, setWebinarMode] = useState<boolean | null>(null);
  const [livekitConfig, setLivekitConfig] = useState<{ url: string; token: string } | null>(null);

  const activeRoom = rooms.find((room) => room.id === activeRoomId) ?? rooms[0] ?? null;
  const liveSession = activeRoom?.sessions.find((session) => session.status === "LIVE") ?? null;
  const latestSession = activeRoom?.sessions[0] ?? null;
  const activeOpsItems = opsQueue.items.filter((item) => !activeRoom || item.room.id === activeRoom.id);

  async function loadMeet(nextRoomId?: string) {
    const token = getAuthToken();

    if (!token) {
      setError("Sign in first to open StepUp Meet.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [roomResult, summaryResult, opsResult] = await Promise.all([
        authorizedRequest<PaginatedResult<MeetRoom>>(`/api/v1/meet/rooms?page=${roomPage}&pageSize=25`, token),
        authorizedRequest<MeetSummary>("/api/v1/meet/summary", token),
        authorizedRequest<MeetOpsQueue>("/api/v1/meet/ops-queue", token).catch(() => ({
          counts: { total: 0, critical: 0, high: 0, medium: 0 },
          items: []
        }))
      ]);

      setRooms(roomResult.items);
      setRoomHasNextPage(roomResult.meta.hasNextPage);
      setSummary(summaryResult);
      setOpsQueue(opsResult);

      const active =
        nextRoomId ||
        (activeRoomId && roomResult.items.some((room) => room.id === activeRoomId) ? activeRoomId : "") ||
        roomResult.items[0]?.id ||
        "";
      setActiveRoomId(active);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load meeting rooms.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadMeet();
  }, [roomPage]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeRoom) {
      setRoomReport(null);
      setSessionReadiness({});
      return;
    }

    void Promise.all([
      authorizedRequest<MeetRoomReport>(`/api/v1/meet/rooms/${activeRoom.id}/report`, token),
      authorizedRequest<MeetRoomReadiness>(`/api/v1/meet/rooms/${activeRoom.id}/readiness`, token).catch(
        () => null
      ),
      authorizedRequest<MeetOpsQueue>(`/api/v1/meet/ops-queue?roomId=${activeRoom.id}`, token).catch(() => ({
        counts: { total: 0, critical: 0, high: 0, medium: 0 },
        items: []
      })),
      Promise.all(
        activeRoom.sessions.map(async (session) => {
          const readiness = await authorizedRequest<MeetSessionReadiness>(
            `/api/v1/meet/rooms/${activeRoom.id}/sessions/${session.id}/readiness`,
            token
          ).catch(() => null);

          return [session.id, readiness] as const;
        })
      )
    ])
      .then(([reportResult, readinessResult, opsResult, sessionResults]) => {
        setRoomReport(reportResult);
        setRoomReadiness(readinessResult);
        setOpsQueue(opsResult);
        setSessionReadiness(
          Object.fromEntries(sessionResults.filter((item): item is readonly [string, MeetSessionReadiness] => Boolean(item[1])))
        );
      })
      .catch(() => {
        setRoomReport(null);
        setRoomReadiness(null);
        setSessionReadiness({});
      });
  }, [activeRoom?.id]);

  async function downloadRoomExport(format: "json" | "txt") {
    const token = getAuthToken();
    if (!token || !activeRoom) {
      return;
    }

    setRoomMessage("Preparing room export...");

    try {
      const response = await fetch(`${apiBase}/api/v1/meet/rooms/${activeRoom.id}/export?format=${format}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { message?: string } | null;
        throw new Error(payload?.message ?? "Unable to export room.");
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = `${(activeRoom.name || "meet-room").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.${format}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      setRoomMessage("Room export downloaded.");
    } catch (requestError) {
      setRoomMessage(requestError instanceof Error ? requestError.message : "Unable to export room.");
    }
  }

  async function exportMeetSuite(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) {
      return;
    }

    setMessage(`Preparing ${format.toUpperCase()} export...`);

    try {
      const payload = await authorizedRequest<MeetSuiteExportResponse>(
        `/api/v1/meet/export?format=${format}`,
        token
      );

      downloadFile(
        payload.filename,
        payload.content,
        format === "json" ? "application/json" : "text/csv;charset=utf-8"
      );
      setMessage(`Exported ${payload.summary.totals.rooms} meeting rooms.`);
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to export meet suite.");
    }
  }

  async function handleCreateRoom(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setMessage("Sign in again to create meeting rooms.");
      return;
    }

    setMessage("Scheduling meeting room...");

    try {
      await authorizedRequest("/api/v1/meet/rooms", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined,
          accessMode: String(formData.get("accessMode") ?? "PRIVATE"),
          roomPassword: String(formData.get("roomPassword") ?? "").trim() || undefined,
          scheduledStartAt: String(formData.get("scheduledStartAt") ?? "").trim() || undefined,
          scheduledEndAt: String(formData.get("scheduledEndAt") ?? "").trim() || undefined,
          recordingEnabled: String(formData.get("recordingEnabled") ?? "") === "on"
        })
      });

      setMessage("Meeting room created.");
      await loadMeet();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create meeting room.");
    }
  }

  async function handleStartSession(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeRoom) {
      setSessionMessage("Choose a room first.");
      return;
    }

    setSessionMessage("Starting live session...");

    try {
      await authorizedRequest(`/api/v1/meet/rooms/${activeRoom.id}/sessions`, token, {
        method: "POST",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          agenda: String(formData.get("agenda") ?? "").trim() || undefined,
          recordingEnabled: String(formData.get("recordingEnabled") ?? "") === "on"
        })
      });

      setSessionMessage("Session started.");
      await loadMeet();
    } catch (requestError) {
      setSessionMessage(requestError instanceof Error ? requestError.message : "Unable to start session.");
    }
  }

  async function handleJoinRoom(role: string) {
    const token = getAuthToken();

    if (!token || !activeRoom) {
      setJoinMessage("Choose a room first.");
      return;
    }

    setJoinMessage("Joining room...");

    try {
      const result = await authorizedRequest<{
        joinUrl: string;
        livekitRoomName: string;
        participantCount: number;
        livekit: LivekitJoinToken;
      }>(`/api/v1/meet/rooms/${activeRoom.id}/join`, token, {
        method: "POST",
        body: JSON.stringify({ role })
      });

      setJoinToken(result.livekit);
      setJoinMessage(
        `Joined. Workspace URL: ${result.joinUrl} | Live room: ${result.livekitRoomName} | Participants: ${result.participantCount}`
      );
      await loadMeet();
    } catch (requestError) {
      setJoinMessage(requestError instanceof Error ? requestError.message : "Unable to join room.");
    }
  }

  async function handleGenerateToken(role: string) {
    const token = getAuthToken();

    if (!token || !activeRoom) {
      setJoinMessage("Choose a room first.");
      return;
    }

    setJoinMessage("Generating LiveKit token...");

    try {
      const result = await authorizedRequest<LivekitJoinToken>(`/api/v1/meet/rooms/${activeRoom.id}/token`, token, {
        method: "POST",
        body: JSON.stringify({ role })
      });

      setJoinToken(result);
      setJoinMessage(
        result.enabled
          ? `LiveKit token ready for room ${result.roomName}.`
          : `LiveKit is not configured yet. Room ${result.roomName} is prepared locally.`
      );
    } catch (requestError) {
      setJoinMessage(requestError instanceof Error ? requestError.message : "Unable to generate join token.");
    }
  }

  async function handleEndSession(sessionId: string, formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeRoom) {
      setSessionMessage("Choose a room first.");
      return;
    }

    setSessionMessage("Closing session...");

    try {
      await authorizedRequest(`/api/v1/meet/rooms/${activeRoom.id}/sessions/${sessionId}/end`, token, {
        method: "POST",
        body: JSON.stringify({
          summary: String(formData.get("summary") ?? "").trim() || undefined,
          recordingUrl: String(formData.get("recordingUrl") ?? "").trim() || undefined,
          actionItems: String(formData.get("actionItems") ?? "")
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean)
        })
      });

      setSessionMessage("Session closed.");
      await loadMeet();
    } catch (requestError) {
      setSessionMessage(requestError instanceof Error ? requestError.message : "Unable to close session.");
    }
  }

  async function handleDuplicateSession(sessionId: string) {
    const token = getAuthToken();

    if (!token || !activeRoom) {
      setSessionMessage("Choose a room first.");
      return;
    }

    setSessionMessage("Duplicating session...");

    try {
      await authorizedRequest(`/api/v1/meet/rooms/${activeRoom.id}/sessions/${sessionId}/duplicate`, token, {
        method: "POST"
      });
      setSessionMessage("Session duplicated.");
      await loadMeet();
    } catch (requestError) {
      setSessionMessage(requestError instanceof Error ? requestError.message : "Unable to duplicate session.");
    }
  }

  async function handleDeleteSession(sessionId: string) {
    const token = getAuthToken();

    if (!token || !activeRoom) {
      setSessionMessage("Choose a room first.");
      return;
    }

    setSessionMessage("Deleting session...");

    try {
      await authorizedRequest(`/api/v1/meet/rooms/${activeRoom.id}/sessions/${sessionId}`, token, {
        method: "DELETE"
      });
      setSessionMessage("Session deleted.");
      await loadMeet();
    } catch (requestError) {
      setSessionMessage(requestError instanceof Error ? requestError.message : "Unable to delete session.");
    }
  }

  async function handleUpdateRoom(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeRoom) {
      setRoomMessage("Choose a room first.");
      return;
    }

    setRoomMessage("Updating room...");

    try {
      await authorizedRequest(`/api/v1/meet/rooms/${activeRoom.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || null,
          accessMode: String(formData.get("accessMode") ?? activeRoom.accessMode),
          roomPassword: String(formData.get("roomPassword") ?? "").trim() || null,
          scheduledStartAt: String(formData.get("scheduledStartAt") ?? "").trim() || null,
          scheduledEndAt: String(formData.get("scheduledEndAt") ?? "").trim() || null,
          status: String(formData.get("status") ?? activeRoom.status),
          recordingEnabled: String(formData.get("recordingEnabled") ?? "") === "on"
        })
      });

      setRoomMessage("Room updated.");
      await loadMeet();
    } catch (requestError) {
      setRoomMessage(requestError instanceof Error ? requestError.message : "Unable to update room.");
    }
  }

  async function handleDuplicateRoom() {
    const token = getAuthToken();

    if (!token || !activeRoom) {
      setRoomMessage("Choose a room first.");
      return;
    }

    setRoomMessage("Duplicating room...");

    try {
      const duplicated = await authorizedRequest<MeetRoom>(`/api/v1/meet/rooms/${activeRoom.id}/duplicate`, token, {
        method: "POST"
      });

      setRoomMessage("Room duplicated.");
      await loadMeet(duplicated.id);
    } catch (requestError) {
      setRoomMessage(requestError instanceof Error ? requestError.message : "Unable to duplicate room.");
    }
  }

  async function handleDeleteRoom() {
    const token = getAuthToken();

    if (!token || !activeRoom) {
      setRoomMessage("Choose a room first.");
      return;
    }

    setRoomMessage("Deleting room...");

    try {
      await authorizedRequest(`/api/v1/meet/rooms/${activeRoom.id}`, token, {
        method: "DELETE"
      });

      setJoinToken(null);
      setRoomReport(null);
      setRoomMessage("Room deleted.");
      await loadMeet();
    } catch (requestError) {
      setRoomMessage(requestError instanceof Error ? requestError.message : "Unable to delete room.");
    }
  }

  async function handleParticipantUpdate(
    participantId: string,
    updates: { isMuted?: boolean; leftAt?: string; role?: string }
  ) {
    const token = getAuthToken();

    if (!token || !activeRoom) {
      setJoinMessage("Choose a room first.");
      return;
    }

    setJoinMessage("Updating participant...");

    try {
      await authorizedRequest(`/api/v1/meet/rooms/${activeRoom.id}/participants/${participantId}`, token, {
        method: "PATCH",
        body: JSON.stringify(updates)
      });

      setJoinMessage("Participant updated.");
      await loadMeet();
    } catch (requestError) {
      setJoinMessage(requestError instanceof Error ? requestError.message : "Unable to update participant.");
    }
  }

  function focusOpsItem(item: MeetOpsQueue["items"][number]) {
    setActiveRoomId(item.room.id);

    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        document.getElementById("meet-room-detail")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  async function handleStartRecording(sessionId: string) {
    const token = getAuthToken();
    if (!token || !activeRoom) return;

    setSessionMessage("Starting recording...");
    try {
      await authorizedRequest(`/api/v1/meet/rooms/${activeRoom.id}/sessions/${sessionId}/recordings/start`, token, {
        method: "POST",
        body: JSON.stringify({})
      });
      setSessionMessage("Recording started.");
      await loadRecordings(sessionId);
    } catch (requestError) {
      setSessionMessage(requestError instanceof Error ? requestError.message : "Unable to start recording.");
    }
  }

  async function handleStopRecording(sessionId: string) {
    const token = getAuthToken();
    if (!token || !activeRoom) return;

    setSessionMessage("Stopping recording...");
    try {
      await authorizedRequest(`/api/v1/meet/rooms/${activeRoom.id}/sessions/${sessionId}/recordings/stop`, token, {
        method: "POST",
        body: JSON.stringify({})
      });
      setSessionMessage("Recording stopped.");
      await loadRecordings(sessionId);
    } catch (requestError) {
      setSessionMessage(requestError instanceof Error ? requestError.message : "Unable to stop recording.");
    }
  }

  async function loadRecordings(sessionId: string) {
    const token = getAuthToken();
    if (!token || !activeRoom) return;

    try {
      const result = await authorizedRequest<Array<{ id: string; status: string; url?: string; startedAt: Date }>>(
        `/api/v1/meet/rooms/${activeRoom.id}/sessions/${sessionId}/recordings`,
        token
      );
      setRecordings(result);
    } catch {
      setRecordings([]);
    }
  }

  async function handleAppendTranscript(sessionId: string, formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeRoom) return;

    setSessionMessage("Appending transcript...");
    try {
      const speaker = String(formData.get("speaker") ?? "").trim();
      const text = String(formData.get("text") ?? "").trim();
      if (!speaker || !text) return;

      await authorizedRequest(`/api/v1/meet/rooms/${activeRoom.id}/sessions/${sessionId}/transcripts`, token, {
        method: "POST",
        body: JSON.stringify({
          segments: [{ speaker, text }]
        })
      });
      setSessionMessage("Transcript appended.");
      await loadTranscripts(sessionId);
    } catch (requestError) {
      setSessionMessage(requestError instanceof Error ? requestError.message : "Unable to append transcript.");
    }
  }

  async function loadTranscripts(sessionId: string) {
    const token = getAuthToken();
    if (!token || !activeRoom) return;

    try {
      const result = await authorizedRequest<Array<{ speaker: string; text: string; timestamp?: string }>>(
        `/api/v1/meet/rooms/${activeRoom.id}/sessions/${sessionId}/transcripts`,
        token
      );
      setTranscripts(result);
    } catch {
      setTranscripts([]);
    }
  }

  async function handleKickParticipant(participantId: string) {
    const token = getAuthToken();
    if (!token || !activeRoom) return;

    setJoinMessage("Kicking participant...");
    try {
      await authorizedRequest(`/api/v1/meet/rooms/${activeRoom.id}/participants/${participantId}/kick`, token, {
        method: "POST",
        body: JSON.stringify({})
      });
      setJoinMessage("Participant kicked.");
      await loadMeet();
    } catch (requestError) {
      setJoinMessage(requestError instanceof Error ? requestError.message : "Unable to kick participant.");
    }
  }

  async function handleToggleScreenShare(participantId: string, enabled: boolean) {
    const token = getAuthToken();
    if (!token || !activeRoom) return;

    setJoinMessage("Updating screen sharing...");
    try {
      await authorizedRequest(`/api/v1/meet/rooms/${activeRoom.id}/participants/${participantId}`, token, {
        method: "PATCH",
        body: JSON.stringify({ screenSharingEnabled: enabled })
      });
      setJoinMessage("Screen sharing updated.");
      await loadMeet();
    } catch (requestError) {
      setJoinMessage(requestError instanceof Error ? requestError.message : "Unable to update screen sharing.");
    }
  }

  async function handleToggleWebinarMode() {
    const token = getAuthToken();
    if (!token || !activeRoom) return;

    const next = !webinarMode;
    setRoomMessage(next ? "Enabling webinar mode..." : "Disabling webinar mode...");
    try {
      await authorizedRequest(`/api/v1/meet/rooms/${activeRoom.id}/webinar-mode`, token, {
        method: "POST",
        body: JSON.stringify({ enabled: next })
      });
      setWebinarMode(next);
      setRoomMessage(next ? "Webinar mode enabled." : "Webinar mode disabled.");
    } catch (requestError) {
      setRoomMessage(requestError instanceof Error ? requestError.message : "Unable to toggle webinar mode.");
    }
  }

  async function loadWebinarMode() {
    const token = getAuthToken();
    if (!token || !activeRoom) return;

    try {
      const result = await authorizedRequest<{ webinarMode: boolean }>(`/api/v1/meet/rooms/${activeRoom.id}/webinar-mode`, token);
      setWebinarMode(result.webinarMode);
    } catch {
      setWebinarMode(false);
    }
  }

  async function loadLivekitConfig() {
    const token = getAuthToken();
    if (!token || !activeRoom) return;

    try {
      const result = await authorizedRequest<{ url: string; token: string }>(`/api/v1/meet/rooms/${activeRoom.id}/livekit-config`, token);
      setLivekitConfig(result);
    } catch {
      setLivekitConfig(null);
    }
  }

  useEffect(() => {
    if (activeRoom) {
      void loadWebinarMode();
      void loadLivekitConfig();
      if (liveSession) {
        void loadRecordings(liveSession.id);
        void loadTranscripts(liveSession.id);
      } else {
        setRecordings([]);
        setTranscripts([]);
      }
    } else {
      setWebinarMode(null);
      setLivekitConfig(null);
      setRecordings([]);
      setTranscripts([]);
    }
  }, [activeRoom?.id]);

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Meet</div>
          <h1>Schedule, run, and summarize meeting rooms from the workspace.</h1>
          <p>
            Meet now tracks rooms, live sessions, participants, and summary output so every call can
            feed into company knowledge and ATMA memory.
          </p>
          <div className="hero-actions">
            <button className="button button-primary" type="button" onClick={() => void exportMeetSuite("json")}>
              Export JSON
            </button>
            <button className="button button-secondary" type="button" onClick={() => void exportMeetSuite("csv")}>
              Export CSV
            </button>
            <Link className="button button-primary" href="/workspace/calendar">
              Open Calendar
            </Link>
            <Link className="button button-secondary" href="/workspace/webinar">
              Open Webinar
            </Link>
            <Link className="button button-secondary" href="/workspace">
              Back to workspace
            </Link>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <Image src={meetHero} alt="StepUp Meet visual" width={960} height={720} />
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Meeting snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Rooms</strong><p>{summary?.totalRooms ?? 0}</p></div>
            <div><strong>Sessions</strong><p>{summary?.totalSessions ?? 0}</p></div>
            <div><strong>Live</strong><p>{summary?.liveSessions ?? 0}</p></div>
            <div><strong>Completed</strong><p>{summary?.completedSessions ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Participants</strong>
                <p>Across all meeting rooms</p>
              </div>
              <span>{summary?.totalParticipants ?? 0}</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Live rooms</strong>
                <p>Currently active meeting spaces</p>
              </div>
              <span>{summary?.liveRooms ?? 0}</span>
            </div>
          </div>
          <div className="workspace-metrics">
            <div><strong>Ops queue</strong><p>{opsQueue.counts.total}</p></div>
            <div><strong>Critical</strong><p>{opsQueue.counts.critical}</p></div>
            <div><strong>High</strong><p>{opsQueue.counts.high}</p></div>
            <div><strong>Medium</strong><p>{opsQueue.counts.medium}</p></div>
          </div>
          {summary?.latestSession ? (
            <div className="stack-item">
              <strong>Latest session</strong>
              <p>{summary.latestSession.title}</p>
              <p>
                {summary.latestSession.participantCount} participants | {summary.latestSession.status}
              </p>
              <p>{summary.latestSession.summary ?? "Summary pending"}</p>
            </div>
          ) : null}
          {summary?.aiSummary ? (
            <div className="stack-item">
              <strong>ATMA summary lane</strong>
              <p>{summary.aiSummary}</p>
            </div>
          ) : null}
          <div className="workspace-list">
            {activeOpsItems.length ? (
              activeOpsItems.slice(0, 4).map((item) => (
                <div className="workspace-list-item" key={item.id}>
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.summary}</p>
                    {item.reasons.length ? <p>{item.reasons.join(" | ")}</p> : null}
                  </div>
                  <div className="workspace-inline-actions">
                    <span>{item.priority.toUpperCase()}</span>
                    <button className="button button-secondary" type="button" onClick={() => focusOpsItem(item)}>
                      {item.actionLabel}
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="muted">No Meet ops items right now.</p>
            )}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Room setup</div>
          <h2>Create meeting room</h2>
          <form className="auth-form workspace-form" action={(formData) => void handleCreateRoom(formData)}>
            <label className="field"><span>Name</span><input name="name" placeholder="Weekly Ops Review" required /></label>
            <label className="field"><span>Slug</span><input name="slug" placeholder="weekly-ops-review" required /></label>
            <label className="field"><span>Description</span><textarea name="description" rows={3} placeholder="Weekly operating review for leadership." /></label>
            <label className="field"><span>Access mode</span><select name="accessMode" defaultValue="PRIVATE"><option value="PRIVATE">Private</option><option value="PUBLIC">Public</option><option value="WAITING_ROOM">Waiting Room</option></select></label>
            <label className="field"><span>Password</span><input name="roomPassword" placeholder="Optional room password" /></label>
            <label className="field"><span>Scheduled start (ISO)</span><input name="scheduledStartAt" placeholder="2026-03-20T09:00:00.000Z" /></label>
            <label className="field"><span>Scheduled end (ISO)</span><input name="scheduledEndAt" placeholder="2026-03-20T10:00:00.000Z" /></label>
            <label className="checkbox-row"><input type="checkbox" name="recordingEnabled" /> Enable recording</label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">Create room</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide" id="meet-room-detail">
          <div className="eyebrow">Rooms</div>
          <h2>{activeRoom?.name ?? "Choose a room"}</h2>
          <div className="workspace-list">
            {rooms.length ? rooms.map((room) => (
              <button
                key={room.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeRoom?.id === room.id ? " is-active" : ""}`}
                onClick={() => setActiveRoomId(room.id)}
              >
                <div>
                  <strong>{room.name}</strong>
                  <p>
                    {room.accessMode} | {room.participants.length} participants | {room.sessions.length} sessions
                  </p>
                </div>
                <span>{room.status}</span>
              </button>
            )) : <p className="muted">{loading ? "Loading rooms..." : "No meeting rooms yet."}</p>}
          </div>
          <div className="hero-actions">
            <button className="button button-secondary" type="button" disabled={roomPage <= 1} onClick={() => setRoomPage((current) => Math.max(1, current - 1))}>
              Previous rooms
            </button>
            <button className="button button-secondary" type="button" disabled={!roomHasNextPage} onClick={() => setRoomPage((current) => current + 1)}>
              Next rooms
            </button>
          </div>

          {activeRoom ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Status</strong><p>{activeRoom.status}</p></div>
                <div><strong>Recording</strong><p>{activeRoom.recordingEnabled ? "Enabled" : "Disabled"}</p></div>
                <div><strong>Starts</strong><p>{activeRoom.scheduledStartAt ? new Date(activeRoom.scheduledStartAt).toLocaleString() : "--"}</p></div>
                <div><strong>Ends</strong><p>{activeRoom.scheduledEndAt ? new Date(activeRoom.scheduledEndAt).toLocaleString() : "--"}</p></div>
              </div>
              {roomReport ? (
                <div className="workspace-metrics">
                  <div><strong>Unique attendees</strong><p>{roomReport.totals.uniqueAttendees}</p></div>
                  <div><strong>Minutes</strong><p>{roomReport.totals.totalMinutes}</p></div>
                  <div><strong>Present now</strong><p>{roomReport.totals.currentlyPresent}</p></div>
                  <div><strong>Completed</strong><p>{roomReport.totals.completedSessions}</p></div>
                </div>
              ) : null}
              {roomReadiness ? (
                <div className="stack-item">
                  <strong>Room readiness</strong>
                  <div className="workspace-metrics">
                    <div><strong>Sessions</strong><p>{roomReadiness.metrics.sessions}</p></div>
                    <div><strong>Present</strong><p>{roomReadiness.metrics.currentlyPresent}</p></div>
                    <div><strong>Missing recordings</strong><p>{roomReadiness.metrics.missingRecordings}</p></div>
                    <div><strong>Last session</strong><p>{roomReadiness.metrics.lastSessionDays !== null ? `${roomReadiness.metrics.lastSessionDays}d` : "N/A"}</p></div>
                  </div>
                  {roomReadiness.blockers.length ? (
                    <div className="workspace-list">
                      {roomReadiness.blockers.map((blocker) => (
                        <div className="workspace-list-item" key={blocker}>
                          <div><strong>Blocker</strong><p>{blocker}</p></div>
                          <span>Fix now</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="muted">No critical room blockers right now.</p>
                  )}
                  {roomReadiness.warnings.length ? (
                    <div className="workspace-list">
                      {roomReadiness.warnings.map((warning) => (
                        <div className="workspace-list-item" key={warning}>
                          <div><strong>Watch item</strong><p>{warning}</p></div>
                          <span>Monitor</span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
              {roomReport?.roleMix ? (
                <div className="workspace-list">
                  {Object.entries(roomReport.roleMix).map(([role, count]) => (
                    <div className="workspace-list-item" key={role}>
                      <div>
                        <strong>{role}</strong>
                        <p>Participant mix</p>
                      </div>
                      <span>{count}</span>
                    </div>
                  ))}
                </div>
              ) : null}
              {liveSession ? (
                <div className="stack-item">
                  <strong>Live session</strong>
                  <p>
                    {liveSession.title} | {liveSession.participantCount} participants | {liveSession.status}
                  </p>
                  <p>{liveSession.summary ?? "Summary pending."}</p>
                  {sessionReadiness[liveSession.id]?.blockers.length ? (
                    <p className="form-error">{sessionReadiness[liveSession.id].blockers[0]}</p>
                  ) : null}
                </div>
              ) : latestSession ? (
                <div className="stack-item">
                  <strong>Latest session</strong>
                  <p>
                    {latestSession.title} | {latestSession.participantCount} participants | {latestSession.status}
                  </p>
                  <p>{latestSession.summary ?? "Summary pending."}</p>
                  {sessionReadiness[latestSession.id]?.warnings.length ? (
                    <p className="muted">{sessionReadiness[latestSession.id].warnings[0]}</p>
                  ) : null}
                </div>
              ) : null}

              <form className="auth-form workspace-form" action={(formData) => void handleStartSession(formData)}>
                <label className="field"><span>Session title</span><input name="title" placeholder={`${activeRoom.name} live session`} required /></label>
                <label className="field"><span>Agenda</span><textarea name="agenda" rows={3} placeholder="Kickoff, approvals, blockers, action items." defaultValue={activeRoom.description ?? ""} /></label>
                <label className="checkbox-row"><input type="checkbox" name="recordingEnabled" defaultChecked={activeRoom.recordingEnabled} /> Recording enabled</label>
                {sessionMessage ? <p className="muted">{sessionMessage}</p> : null}
                <button className="button button-primary" type="submit">Start session</button>
              </form>

              <form className="auth-form workspace-form" action={(formData) => void handleUpdateRoom(formData)}>
                <label className="field"><span>Room name</span><input name="name" defaultValue={activeRoom.name} required /></label>
                <label className="field"><span>Description</span><textarea name="description" rows={3} defaultValue={activeRoom.description ?? ""} /></label>
                <label className="field"><span>Access mode</span><select name="accessMode" defaultValue={activeRoom.accessMode}><option value="PRIVATE">Private</option><option value="PUBLIC">Public</option><option value="WAITING_ROOM">Waiting Room</option></select></label>
                <label className="field"><span>Status</span><select name="status" defaultValue={activeRoom.status}><option value="SCHEDULED">Scheduled</option><option value="LIVE">Live</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option></select></label>
                <label className="field"><span>Password</span><input name="roomPassword" placeholder="Optional room password" /></label>
                <label className="field"><span>Scheduled start</span><input type="datetime-local" name="scheduledStartAt" defaultValue={toIsoValue(activeRoom.scheduledStartAt)} /></label>
                <label className="field"><span>Scheduled end</span><input type="datetime-local" name="scheduledEndAt" defaultValue={toIsoValue(activeRoom.scheduledEndAt)} /></label>
                <label className="checkbox-row"><input type="checkbox" name="recordingEnabled" defaultChecked={activeRoom.recordingEnabled} /> Recording enabled</label>
                {roomMessage ? <p className="muted">{roomMessage}</p> : null}
                <button className="button button-secondary" type="submit">Save room settings</button>
              </form>

              <div className="hero-actions">
                <button className="button button-primary" type="button" onClick={() => void handleJoinRoom("HOST")}>Join as host</button>
                <button className="button button-secondary" type="button" onClick={() => void handleJoinRoom("ATTENDEE")}>Join as attendee</button>
                <button className="button button-secondary" type="button" onClick={() => void handleJoinRoom("PANELIST")}>Join as panelist</button>
                <button className="button button-secondary" type="button" onClick={() => void handleGenerateToken("HOST")}>Generate LiveKit token</button>
                <button className="button button-secondary" type="button" onClick={() => void handleDuplicateRoom()}>Duplicate room</button>
                <button className="button button-secondary" type="button" onClick={() => void handleDeleteRoom()}>Delete room</button>
                <button className="button button-secondary" type="button" onClick={() => void downloadRoomExport("json")}>Export JSON</button>
                <button className="button button-secondary" type="button" onClick={() => void downloadRoomExport("txt")}>Export TXT</button>
              </div>
              {joinMessage ? <p className="muted">{joinMessage}</p> : null}
              {joinToken ? (
                <div className="panel auth-card">
                  <div className="eyebrow">LiveKit access</div>
                  <p className="muted">Room: <strong>{joinToken.roomName}</strong></p>
                  <p className="muted">Server: <strong>{joinToken.url ?? "Not configured"}</strong></p>
                  {joinToken.url ? (
                    <p className="muted">
                      Open client: <a href={joinToken.url} target="_blank" rel="noreferrer">{joinToken.url}</a>
                    </p>
                  ) : null}
                  <textarea
                    className="field"
                    rows={5}
                    readOnly
                    value={joinToken.token ?? "No token issued because LIVEKIT_URL, LIVEKIT_API_KEY, or LIVEKIT_API_SECRET is missing."}
                  />
                </div>
              ) : null}

              <div className="stack-list">
                {activeRoom.sessions.length ? activeRoom.sessions.map((session) => (
                  <div className="stack-item" key={session.id}>
                    {sessionReadiness[session.id] ? (
                      <div className="stack-item">
                        <strong>
                          {sessionReadiness[session.id].blockers.length
                            ? "Session closure blocked"
                            : sessionReadiness[session.id].warnings.length
                              ? "Session needs attention"
                              : "Session ready"}
                        </strong>
                        <div className="workspace-metrics">
                          <div><strong>Duration</strong><p>{sessionReadiness[session.id].metrics.durationMinutes}m</p></div>
                          <div><strong>Active now</strong><p>{sessionReadiness[session.id].metrics.activeParticipants}</p></div>
                          <div><strong>Action items</strong><p>{sessionReadiness[session.id].metrics.actionItemCount}</p></div>
                          <div><strong>Recording linked</strong><p>{sessionReadiness[session.id].metrics.hasRecordingUrl ? "Yes" : "No"}</p></div>
                        </div>
                        {sessionReadiness[session.id].blockers.length ? (
                          <div className="workspace-list">
                            {sessionReadiness[session.id].blockers.map((blocker) => (
                              <div className="workspace-list-item" key={blocker}>
                                <div><strong>Blocker</strong><p>{blocker}</p></div>
                                <span>Fix now</span>
                              </div>
                            ))}
                          </div>
                        ) : null}
                        {sessionReadiness[session.id].warnings.length ? (
                          <div className="workspace-list">
                            {sessionReadiness[session.id].warnings.map((warning) => (
                              <div className="workspace-list-item" key={warning}>
                                <div><strong>Watch item</strong><p>{warning}</p></div>
                                <span>Review</span>
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                    <div className="workspace-metrics">
                      <div><strong>Status</strong><p>{session.status}</p></div>
                      <div><strong>Participants</strong><p>{session.participantCount}</p></div>
                      <div><strong>Recording</strong><p>{session.recordingEnabled ? "Enabled" : "Disabled"}</p></div>
                    </div>
                    <strong>{session.title}</strong>
                    <p>{session.agenda ?? "No agenda captured."}</p>
                    <p>{session.summary ?? "No summary captured yet."}</p>
                    <p>
                      Started {new Date(session.startedAt).toLocaleString()}
                      {session.endedAt ? ` | Ended ${new Date(session.endedAt).toLocaleString()}` : ""}
                    </p>
                    {session.recordingUrl ? (
                      <p>
                        Recording: <a href={session.recordingUrl} target="_blank" rel="noreferrer">{session.recordingUrl}</a>
                      </p>
                    ) : null}
                    {session.actionItems?.length ? (
                      <div className="stack-item">
                        <strong>Action items</strong>
                        <p>{session.actionItems.join(", ")}</p>
                      </div>
                    ) : null}
                    {session.status === "LIVE" ? (
                      <form className="auth-form workspace-form" action={(formData) => void handleEndSession(session.id, formData)}>
                        <label className="field"><span>Summary</span><textarea name="summary" rows={3} placeholder="Key decisions, blockers, and next steps." defaultValue={session.summary ?? ""} /></label>
                        <label className="field"><span>Action items</span><input name="actionItems" placeholder="Follow up, publish notes, send recap" /></label>
                        <label className="field"><span>Recording URL</span><input name="recordingUrl" placeholder="https://..." defaultValue={session.recordingUrl ?? ""} /></label>
                        <button className="button button-secondary" type="submit">Close session</button>
                      </form>
                    ) : null}
                    <div className="hero-actions">
                      <button className="button button-secondary" type="button" onClick={() => void handleDuplicateSession(session.id)}>
                        Duplicate session
                      </button>
                      <button className="button button-secondary" type="button" onClick={() => void handleDeleteSession(session.id)}>
                        Delete session
                      </button>
                    </div>
                    <div className="workspace-list">
                      {session.participants.length ? session.participants.map((participant) => (
                        <div className="workspace-list-item" key={participant.id}>
                          <div>
                            <strong>{participant.userId}</strong>
                            <p>
                              Joined {new Date(participant.joinedAt).toLocaleString()}
                              {participant.leftAt ? ` | Left ${new Date(participant.leftAt).toLocaleString()}` : ""}
                            </p>
                          </div>
                          <div className="hero-actions">
                            <span>{participant.role}{participant.isMuted ? " | Muted" : ""}</span>
                            {participant.role !== "PANELIST" ? (
                              <button className="button button-secondary" type="button" onClick={() => void handleParticipantUpdate(participant.id, { role: "PANELIST" })}>
                                Make panelist
                              </button>
                            ) : null}
                            {participant.role !== "ATTENDEE" ? (
                              <button className="button button-secondary" type="button" onClick={() => void handleParticipantUpdate(participant.id, { role: "ATTENDEE" })}>
                                Make attendee
                              </button>
                            ) : null}
                            <button className="button button-secondary" type="button" onClick={() => void handleParticipantUpdate(participant.id, { isMuted: !participant.isMuted })}>
                              {participant.isMuted ? "Unmute" : "Mute"}
                            </button>
                            {!participant.leftAt ? (
                              <button className="button button-secondary" type="button" onClick={() => void handleParticipantUpdate(participant.id, { leftAt: new Date().toISOString() })}>
                                Mark left
                              </button>
                            ) : null}
                          </div>
                        </div>
                      )) : <p className="muted">No participants yet.</p>}
                    </div>
                  </div>
                )) : <p className="muted">No sessions yet.</p>}
              </div>

              {activeRoom.aiSummary ? (
                <div className="stack-item">
                  <strong>ATMA summary lane</strong>
                  <p>{activeRoom.aiSummary}</p>
                </div>
              ) : null}
            </>
          ) : null}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
