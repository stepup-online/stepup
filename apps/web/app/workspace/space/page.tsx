"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type SpaceRecord = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  coverImage: string | null;
  mode: "INTERNAL" | "COMMUNITY";
  isPublic: boolean;
  requireApproval: boolean;
  memberCount: number;
  postCount: number;
  createdAt: string;
  viewerMembershipStatus: "ACTIVE" | "PENDING" | "REJECTED" | "LEFT" | null;
  viewerMembershipRole: string | null;
  viewerCanJoin: boolean;
  viewerIsMember: boolean;
};

type DirectoryMember = {
  id: string;
  fullName: string;
  email: string;
  role: string;
  title?: string | null;
  department?: string | null;
  managerId?: string | null;
};

type OrgChartLeader = DirectoryMember & {
  reports: Array<DirectoryMember & { reportCount: number }>;
};

type EventHighlight = {
  id: string;
  name: string;
  location: string;
  startAt: string;
  status: string;
  registrationCounts?: {
    total: number;
    confirmed: number;
  };
  seatsRemaining?: number;
};

type ModerationReport = {
  id: string;
  reason: string;
  details: string | null;
  status: string;
  resolution: string | null;
  createdAt: string;
  reporter: DirectoryMember | null;
  post: {
    id: string;
    content: string;
    isPinned: boolean;
    createdAt: string;
    author: DirectoryMember | null;
    space: {
      id: string;
      name: string;
      slug: string;
    };
  };
};

type SpaceBan = {
  id: string;
  reason: string | null;
  createdAt: string;
  user: DirectoryMember | null;
  bannedBy: DirectoryMember | null;
  space: {
    id: string;
    name: string;
    slug: string;
  };
};

type MembershipActionState = {
  note: string;
  leaveNote: string;
};

type ModerationPayload = {
  reports: ModerationReport[];
  bans: SpaceBan[];
};

type SpaceMembershipRecord = {
  id: string;
  status: "ACTIVE" | "PENDING" | "REJECTED" | "LEFT";
  role: string;
  createdAt: string;
  joinedAt: string | null;
  reviewedAt: string | null;
  user: DirectoryMember | null;
  reviewedBy: DirectoryMember | null;
  note?: string | null;
};

type SpaceMembersPayload = {
  space: {
    id: string;
    name: string;
    slug: string;
    requireApproval: boolean;
    memberCount: number;
  };
  viewerMembershipStatus: "ACTIVE" | "PENDING" | "REJECTED" | "LEFT" | null;
  viewerMembershipRole: string | null;
  canModerate: boolean;
  members: SpaceMembershipRecord[];
  pending: SpaceMembershipRecord[];
};

type SpaceOnboardingPayload = {
  pendingMemberships: number;
  pendingApprovals: number;
  acknowledgements: Array<{
    id: string;
    content: string;
    createdAt: string;
    space: {
      id: string;
      name: string;
      slug: string;
    };
  }>;
  recommendedSpaces: Array<{
    id: string;
    name: string;
    slug: string;
    description: string | null;
    mode: "INTERNAL" | "COMMUNITY";
    requireApproval: boolean;
    isPublic: boolean;
    score: number;
  }>;
};

type FeedPost = {
  id: string;
  type: string;
  content: string;
  mediaUrls: string[];
  linkMeta?: {
    url: string;
    title: string;
    description?: string;
    image?: string | null;
  } | null;
  pollOptions?: Array<{
    id: string;
    text: string;
    votes: number;
  }> | null;
  visibility: string;
  isPinned: boolean;
  isAnnouncement: boolean;
  requiresAck: boolean;
  tags: string[];
  reactions: Record<string, string[]>;
  acknowledgements: string[];
  viewCount: number;
  createdAt: string;
  space: {
    id: string;
    name: string;
    slug: string;
    mode: "INTERNAL" | "COMMUNITY";
  };
  author: DirectoryMember | null;
  comments: Array<{
    id: string;
    content: string;
    createdAt: string;
    author: DirectoryMember | null;
  }>;
};

type KudosRecord = {
  id: string;
  message: string;
  badge: string | null;
  createdAt: string;
  fromUser: DirectoryMember | null;
  toUser: DirectoryMember | null;
};

type SpaceExportResponse = {
  format: "json" | "csv";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

type SpaceReadinessPayload = {
  space: {
    id: string;
    name: string;
    slug: string;
    mode: "INTERNAL" | "COMMUNITY";
    isPublic: boolean;
    requireApproval: boolean;
    memberCount: number;
    postCount: number;
  };
  blockers: string[];
  warnings: string[];
  metrics: {
    activeMembers: number;
    pendingMembers: number;
    supporters: number;
    pinnedAnnouncements: number;
    openReports: number;
    requiredAckBacklog: number;
    storyPosts: number;
    lastActivityDays: number | null;
  };
};

type SpaceOpsQueuePayload = {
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
    space: {
      id: string;
      name: string;
      slug: string;
    };
    entityId?: string;
  }>;
};

const heroImage =
  "/assets/generated/Modern_enterprise_collaboration_war_room_with_digi_14159f5a5e.jpeg";
const feedImage = "/assets/generated/Enterprise_mail_and_chat_dashboard_a58c529c81.jpeg";
const REACTIONS = ["👍", "❤️", "🎉", "💡", "👏"];

function downloadFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

const spacePostTemplates = [
  {
    label: "Welcome new members",
    type: "TEXT",
    content: "Welcome to the space. Introduce yourself, your role, and how others can work with you here.",
    tags: "onboarding,welcome",
    isAnnouncement: true,
    requiresAck: true
  },
  {
    label: "Story spotlight",
    type: "STORY",
    content: "Share a short story: what happened, who helped, and what the team learned.",
    tags: "story,culture",
    isAnnouncement: false,
    requiresAck: false
  },
  {
    label: "Community supporter offer",
    type: "TEXT",
    content: "Supporter members get early event access, private Q&A threads, and priority moderator follow-up.",
    tags: "community,monetization,membership",
    isAnnouncement: true,
    requiresAck: false
  }
] as const;

export default function WorkspaceSpacePage() {
  const [spaces, setSpaces] = useState<SpaceRecord[]>([]);
  const [feed, setFeed] = useState<FeedPost[]>([]);
  const [kudos, setKudos] = useState<KudosRecord[]>([]);
  const [directory, setDirectory] = useState<DirectoryMember[]>([]);
  const [orgChart, setOrgChart] = useState<OrgChartLeader[]>([]);
  const [eventHighlights, setEventHighlights] = useState<EventHighlight[]>([]);
  const [onboarding, setOnboarding] = useState<SpaceOnboardingPayload | null>(null);
  const [moderation, setModeration] = useState<ModerationPayload>({ reports: [], bans: [] });
  const [spaceMembers, setSpaceMembers] = useState<SpaceMembersPayload | null>(null);
  const [spaceReadiness, setSpaceReadiness] = useState<SpaceReadinessPayload | null>(null);
  const [spaceOpsQueue, setSpaceOpsQueue] = useState<SpaceOpsQueuePayload>({
    counts: {
      total: 0,
      critical: 0,
      high: 0,
      medium: 0
    },
    items: []
  });
  const [activeSpaceId, setActiveSpaceId] = useState<string>("");
  const [postMessage, setPostMessage] = useState<string | null>(null);
  const [spaceMessage, setSpaceMessage] = useState<string | null>(null);
  const [kudosMessage, setKudosMessage] = useState<string | null>(null);
  const [commentMessage, setCommentMessage] = useState<string | null>(null);
  const [moderationMessage, setModerationMessage] = useState<string | null>(null);
  const [membershipMessage, setMembershipMessage] = useState<string | null>(null);
  const [eventMessage, setEventMessage] = useState<string | null>(null);
  const [postDraft, setPostDraft] = useState({
    type: "TEXT",
    content: "",
    tags: "",
    mediaUrls: "",
    linkUrl: "",
    linkTitle: "",
    linkDescription: "",
    linkImage: "",
    pollOptions: "",
    visibility: "ALL",
    isAnnouncement: false,
    requiresAck: false
  });
  const [feedFilter, setFeedFilter] = useState<"ALL" | "PINNED" | "ANNOUNCEMENTS" | "STORIES" | "EVENTS" | "MEDIA" | "OFFERS" | "ONBOARDING">("ALL");
  const [membershipAction, setMembershipAction] = useState<MembershipActionState>({
    note: "",
    leaveNote: ""
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const activeSpace = useMemo(
    () => spaces.find((space) => space.id === activeSpaceId) ?? spaces[0] ?? null,
    [activeSpaceId, spaces]
  );

  const activeReports = useMemo(
    () =>
      moderation.reports.filter(
        (report) => !activeSpace || report.post.space.id === activeSpace.id
      ),
    [activeSpace, moderation.reports]
  );

  const activeBans = useMemo(
    () => moderation.bans.filter((ban) => !activeSpace || ban.space.id === activeSpace.id),
    [activeSpace, moderation.bans]
  );
  const activeOpsItems = useMemo(
    () => spaceOpsQueue.items.filter((item) => !activeSpace || item.space.id === activeSpace.id),
    [activeSpace, spaceOpsQueue.items]
  );

  const canPublishInActiveSpace =
    !activeSpace ||
    spaceMembers?.canModerate ||
    (activeSpace.mode === "INTERNAL" && !activeSpace.requireApproval) ||
    spaceMembers?.viewerMembershipStatus === "ACTIVE";

  const canManageActiveSpace = Boolean(spaceMembers?.canModerate);
  const visibleFeed = useMemo(() => {
    if (feedFilter === "ALL") {
      return feed;
    }

    if (feedFilter === "PINNED") {
      return feed.filter((post) => post.isPinned);
    }

    if (feedFilter === "ANNOUNCEMENTS") {
      return feed.filter((post) => post.isAnnouncement);
    }

    if (feedFilter === "STORIES") {
      return feed.filter((post) => post.type === "STORY");
    }

    if (feedFilter === "EVENTS") {
      return feed.filter((post) => post.tags.includes("event"));
    }

    if (feedFilter === "MEDIA") {
      return feed.filter((post) => post.mediaUrls.length > 0 || post.type === "PHOTO" || post.type === "DOCUMENT");
    }

    if (feedFilter === "OFFERS") {
      return feed.filter((post) => post.tags.includes("membership") || post.tags.includes("sponsor"));
    }

    return feed.filter((post) => post.tags.includes("onboarding") || post.requiresAck);
  }, [feed, feedFilter]);
  const communitySignals = useMemo(
    () => ({
      stories: feed.filter((post) => post.type === "STORY").length,
      media: feed.filter((post) => post.mediaUrls.length > 0 || post.type === "PHOTO").length,
      offers: feed.filter((post) => post.tags.includes("membership") || post.tags.includes("sponsor")).length,
      acknowledgements: feed.filter((post) => post.requiresAck).length
    }),
    [feed]
  );

  async function loadSpaceData() {
    const token = getAuthToken();

    if (!token) {
      setError("Sign in first to open StepUp Space.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [spaceResult, directoryResult, orgChartResult, eventResult, kudosResult, moderationResult, onboardingResult, opsQueueResult] = await Promise.all([
        authorizedRequest<SpaceRecord[]>("/api/v1/space/spaces", token),
        authorizedRequest<DirectoryMember[]>("/api/v1/space/directory", token),
        authorizedRequest<OrgChartLeader[]>("/api/v1/space/org-chart", token),
        authorizedRequest<{ items: EventHighlight[] }>("/api/v1/events?status=PUBLISHED&pageSize=6", token).catch(
          () => ({ items: [] })
        ),
        authorizedRequest<KudosRecord[]>("/api/v1/space/kudos", token),
        authorizedRequest<ModerationPayload>("/api/v1/space/moderation", token).catch(() => ({
          reports: [],
          bans: []
        })),
        authorizedRequest<SpaceOnboardingPayload>("/api/v1/space/onboarding", token).catch(() => ({
          pendingMemberships: 0,
          pendingApprovals: 0,
          acknowledgements: [],
          recommendedSpaces: []
        })),
        authorizedRequest<SpaceOpsQueuePayload>("/api/v1/space/ops-queue", token).catch(() => ({
          counts: {
            total: 0,
            critical: 0,
            high: 0,
            medium: 0
          },
          items: []
        }))
      ]);

      setSpaces(spaceResult);
      setDirectory(directoryResult);
      setOrgChart(orgChartResult);
      setEventHighlights(eventResult.items);
      setKudos(kudosResult);
      setModeration(moderationResult);
      setOnboarding(onboardingResult);
      setSpaceOpsQueue(opsQueueResult);

      const chosenSpaceId = activeSpaceId || spaceResult[0]?.id || "";
      setActiveSpaceId(chosenSpaceId);

      if (chosenSpaceId) {
        const [feedResult, membersResult, readinessResult] = await Promise.all([
          authorizedRequest<FeedPost[]>(`/api/v1/space/feed?spaceId=${chosenSpaceId}`, token),
          authorizedRequest<SpaceMembersPayload>(`/api/v1/space/spaces/${chosenSpaceId}/members`, token),
          authorizedRequest<SpaceReadinessPayload>(`/api/v1/space/spaces/${chosenSpaceId}/readiness`, token).catch(
            () => null
          )
        ]);

        setFeed(feedResult);
        setSpaceMembers(membersResult);
        setSpaceReadiness(readinessResult);
      } else {
        setFeed([]);
        setSpaceMembers(null);
        setSpaceReadiness(null);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load StepUp Space.");
    } finally {
      setLoading(false);
    }
  }

  async function handleExportSpace(format: "json" | "csv") {
    const token = getAuthToken();

    if (!token) {
      return;
    }

    setSpaceMessage(`Exporting space ${format.toUpperCase()}...`);

    try {
      const params = new URLSearchParams({ format });
      if (activeSpace?.id) {
        params.set("spaceId", activeSpace.id);
      }

      const response = await authorizedRequest<SpaceExportResponse>(`/api/v1/space/export?${params.toString()}`, token);
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `space-export-${activeSpace?.slug ?? "workspace"}-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setSpaceMessage(`Space ${format.toUpperCase()} exported.`);
    } catch (requestError) {
      setSpaceMessage(requestError instanceof Error ? requestError.message : "Unable to export space data.");
    }
  }

  useEffect(() => {
    void loadSpaceData();
  }, []);

  useEffect(() => {
    const token = getAuthToken();

    if (!token || !activeSpaceId) {
      return;
    }

    void authorizedRequest<FeedPost[]>(`/api/v1/space/feed?spaceId=${activeSpaceId}`, token)
      .then(async (result) => {
        setFeed(result);
        const [membersResult, readinessResult, opsQueueResult] = await Promise.all([
          authorizedRequest<SpaceMembersPayload>(`/api/v1/space/spaces/${activeSpaceId}/members`, token),
          authorizedRequest<SpaceReadinessPayload>(`/api/v1/space/spaces/${activeSpaceId}/readiness`, token).catch(
            () => null
          ),
          authorizedRequest<SpaceOpsQueuePayload>(`/api/v1/space/ops-queue?spaceId=${activeSpaceId}`, token).catch(
            () => ({
              counts: {
                total: 0,
                critical: 0,
                high: 0,
                medium: 0
              },
              items: []
            })
          )
        ]);
        setSpaceMembers(membersResult);
        setSpaceReadiness(readinessResult);
        setSpaceOpsQueue(opsQueueResult);
      })
      .catch((requestError) =>
        setError(requestError instanceof Error ? requestError.message : "Unable to refresh feed.")
      );
  }, [activeSpaceId]);

  async function handleCreateSpace(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setSpaceMessage("Sign in again to create spaces.");
      return;
    }

    setSpaceMessage("Creating StepUp Space...");

    try {
      await authorizedRequest("/api/v1/space/spaces", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined,
          mode: String(formData.get("mode") ?? "INTERNAL"),
          isPublic: String(formData.get("isPublic") ?? "") === "on",
          requireApproval: String(formData.get("requireApproval") ?? "") === "on"
        })
      });

      setSpaceMessage("Space created.");
      await loadSpaceData();
    } catch (requestError) {
      setSpaceMessage(
        requestError instanceof Error ? requestError.message : "Unable to create space."
      );
    }
  }

  async function handleCreatePost(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeSpace) {
      setPostMessage("Choose a space first.");
      return;
    }

    setPostMessage("Publishing update...");

    try {
      await authorizedRequest("/api/v1/space/posts", token, {
        method: "POST",
        body: JSON.stringify({
          spaceId: activeSpace.id,
          type: String(formData.get("type") ?? "TEXT"),
          content: String(formData.get("content") ?? "").trim(),
          mediaUrls: String(formData.get("mediaUrls") ?? "")
            .split(/\r?\n/)
            .map((value) => value.trim())
            .filter(Boolean),
          linkMeta: String(formData.get("linkUrl") ?? "").trim()
            ? {
                url: String(formData.get("linkUrl") ?? "").trim(),
                title: String(formData.get("linkTitle") ?? "").trim() || "Shared link",
                description: String(formData.get("linkDescription") ?? "").trim() || undefined,
                image: String(formData.get("linkImage") ?? "").trim() || undefined
              }
            : undefined,
          pollOptions:
            String(formData.get("type") ?? "TEXT") === "POLL"
              ? String(formData.get("pollOptions") ?? "")
                  .split(/\r?\n/)
                  .map((value, index) => ({
                    id: `option-${index + 1}`,
                    text: value.trim(),
                    votes: 0
                  }))
                  .filter((option) => option.text)
              : undefined,
          visibility: String(formData.get("visibility") ?? "ALL"),
          isAnnouncement: String(formData.get("isAnnouncement") ?? "") === "on",
          requiresAck: String(formData.get("requiresAck") ?? "") === "on",
          tags: String(formData.get("tags") ?? "")
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean)
        })
      });

      setPostMessage("Post published.");
      setPostDraft({
        type: "TEXT",
        content: "",
        tags: "",
        mediaUrls: "",
        linkUrl: "",
        linkTitle: "",
        linkDescription: "",
        linkImage: "",
        pollOptions: "",
        visibility: "ALL",
        isAnnouncement: false,
        requiresAck: false
      });
      await loadSpaceData();
    } catch (requestError) {
      setPostMessage(requestError instanceof Error ? requestError.message : "Unable to publish.");
    }
  }

  function applyPostTemplate(template: (typeof spacePostTemplates)[number]) {
    setPostDraft({
      type: template.type,
      content: template.content,
      tags: template.tags,
      mediaUrls: "",
      linkUrl: "",
      linkTitle: "",
      linkDescription: "",
      linkImage: "",
      pollOptions: "",
      visibility: template.tags.includes("membership") ? "SUPPORTERS" : "ALL",
      isAnnouncement: template.isAnnouncement,
      requiresAck: template.requiresAck
    });
    setPostMessage(`Loaded template: ${template.label}.`);
  }

  function focusOpsItem(item: SpaceOpsQueuePayload["items"][number]) {
    setActiveSpaceId(item.space.id);

    const targetId =
      item.type === "MEMBERSHIP_APPROVAL"
        ? "space-membership"
        : item.type === "REPORT"
          ? "space-review-queue"
          : "space-feed";

    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  async function handleCreateKudos(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setKudosMessage("Sign in again to send kudos.");
      return;
    }

    setKudosMessage("Sending kudos...");

    try {
      await authorizedRequest("/api/v1/space/kudos", token, {
        method: "POST",
        body: JSON.stringify({
          toUserId: String(formData.get("toUserId") ?? ""),
          message: String(formData.get("message") ?? "").trim(),
          badge: String(formData.get("badge") ?? "").trim() || undefined,
          isPublic: true
        })
      });

      setKudosMessage("Kudos sent.");
      await loadSpaceData();
    } catch (requestError) {
      setKudosMessage(
        requestError instanceof Error ? requestError.message : "Unable to send kudos."
      );
    }
  }

  async function handleCreateComment(postId: string, formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setCommentMessage("Sign in again to comment.");
      return;
    }

    setCommentMessage("Posting comment...");

    try {
      await authorizedRequest(`/api/v1/space/posts/${postId}/comments`, token, {
        method: "POST",
        body: JSON.stringify({
          content: String(formData.get("content") ?? "").trim()
        })
      });

      setCommentMessage("Comment posted.");
      await loadSpaceData();
    } catch (requestError) {
      setCommentMessage(
        requestError instanceof Error ? requestError.message : "Unable to post comment."
      );
    }
  }

  async function handleReaction(postId: string, emoji: string) {
    const token = getAuthToken();

    if (!token) {
      return;
    }

    try {
      await authorizedRequest(`/api/v1/space/posts/${postId}/reactions`, token, {
        method: "POST",
        body: JSON.stringify({ emoji })
      });

      await loadSpaceData();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to react.");
    }
  }

  async function handlePollVote(postId: string, optionId: string) {
    const token = getAuthToken();

    if (!token) {
      return;
    }

    setPostMessage("Recording poll vote...");

    try {
      await authorizedRequest(`/api/v1/space/posts/${postId}/poll-votes`, token, {
        method: "POST",
        body: JSON.stringify({ optionId })
      });

      setPostMessage("Poll vote recorded.");
      await loadSpaceData();
    } catch (requestError) {
      setPostMessage(requestError instanceof Error ? requestError.message : "Unable to record poll vote.");
    }
  }

  async function handleAcknowledge(postId: string) {
    const token = getAuthToken();

    if (!token) {
      return;
    }

    try {
      await authorizedRequest(`/api/v1/space/posts/${postId}/acknowledge`, token, {
        method: "POST"
      });

      await loadSpaceData();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to acknowledge.");
    }
  }

  async function handleReport(postId: string) {
    const token = getAuthToken();

    if (!token) {
      return;
    }

    setModerationMessage("Reporting post...");

    try {
      await authorizedRequest(`/api/v1/space/posts/${postId}/report`, token, {
        method: "POST",
        body: JSON.stringify({
          reason: "Moderation review",
          details: "Flagged from the feed moderation controls."
        })
      });
      setModerationMessage("Post reported for review.");
      await loadSpaceData();
    } catch (requestError) {
      setModerationMessage(
        requestError instanceof Error ? requestError.message : "Unable to report post."
      );
    }
  }

  async function handlePin(postId: string, isPinned: boolean) {
    const token = getAuthToken();

    if (!token) {
      return;
    }

    setModerationMessage(isPinned ? "Removing pin..." : "Pinning post...");

    try {
      await authorizedRequest(`/api/v1/space/posts/${postId}/moderation`, token, {
        method: "PUT",
        body: JSON.stringify({
          isPinned: !isPinned
        })
      });
      setModerationMessage(isPinned ? "Post unpinned." : "Post pinned.");
      await loadSpaceData();
    } catch (requestError) {
      setModerationMessage(
        requestError instanceof Error ? requestError.message : "Unable to update pin state."
      );
    }
  }

  async function handleDeletePost(postId: string) {
    const token = getAuthToken();

    if (!token) {
      return;
    }

    setModerationMessage("Removing post...");

    try {
      await authorizedRequest(`/api/v1/space/posts/${postId}/moderation`, token, {
        method: "PUT",
        body: JSON.stringify({
          remove: true
        })
      });
      setModerationMessage("Post removed.");
      await loadSpaceData();
    } catch (requestError) {
      setModerationMessage(
        requestError instanceof Error ? requestError.message : "Unable to remove post."
      );
    }
  }

  async function handleBanMember(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeSpace) {
      return;
    }

    setModerationMessage("Banning member...");

    try {
      await authorizedRequest(`/api/v1/space/spaces/${activeSpace.id}/bans`, token, {
        method: "POST",
        body: JSON.stringify({
          userId: String(formData.get("userId") ?? "").trim(),
          reason: String(formData.get("reason") ?? "").trim() || undefined
        })
      });
      setModerationMessage("Member banned from the active space.");
      await loadSpaceData();
    } catch (requestError) {
      setModerationMessage(
        requestError instanceof Error ? requestError.message : "Unable to ban member."
      );
    }
  }

  async function handleJoinSpace() {
    const token = getAuthToken();

    if (!token || !activeSpace) {
      return;
    }

    setMembershipMessage(activeSpace.requireApproval ? "Requesting membership..." : "Joining space...");

    try {
      const result = await authorizedRequest<{ status: string }>(
        `/api/v1/space/spaces/${activeSpace.id}/join`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            note: membershipAction.note.trim() || undefined
          })
        }
      );
      setMembershipMessage(
        result.status === "PENDING" ? "Membership request submitted." : "You joined the space."
      );
      await loadSpaceData();
    } catch (requestError) {
      setMembershipMessage(
        requestError instanceof Error ? requestError.message : "Unable to join space."
      );
    }
  }

  async function handleLeaveSpace() {
    const token = getAuthToken();

    if (!token || !activeSpace) {
      return;
    }

    setMembershipMessage("Leaving space...");

    try {
      await authorizedRequest(`/api/v1/space/spaces/${activeSpace.id}/membership`, token, {
        method: "DELETE",
        body: JSON.stringify({
          note: membershipAction.leaveNote.trim() || undefined
        })
      });
      setMembershipMessage("Membership removed.");
      await loadSpaceData();
    } catch (requestError) {
      setMembershipMessage(
        requestError instanceof Error ? requestError.message : "Unable to leave space."
      );
    }
  }

  async function handleReviewMembership(membershipId: string, status: "ACTIVE" | "REJECTED") {
    const token = getAuthToken();

    if (!token) {
      return;
    }

    setMembershipMessage(status === "ACTIVE" ? "Approving member..." : "Rejecting request...");

    try {
      await authorizedRequest(`/api/v1/space/members/${membershipId}/review`, token, {
        method: "PUT",
        body: JSON.stringify({
          status,
          note:
            status === "REJECTED"
              ? "Rejected by moderator."
              : "Approved by moderator."
        })
      });
      setMembershipMessage(status === "ACTIVE" ? "Membership approved." : "Membership rejected.");
      await loadSpaceData();
    } catch (requestError) {
      setMembershipMessage(
        requestError instanceof Error ? requestError.message : "Unable to review membership."
      );
    }
  }

  async function handleUpdateMembershipRole(membershipId: string, role: "MEMBER" | "SUPPORTER" | "MODERATOR") {
    const token = getAuthToken();

    if (!token) {
      return;
    }

    setMembershipMessage(`Updating member role to ${role.toLowerCase()}...`);

    try {
      await authorizedRequest(`/api/v1/space/members/${membershipId}/role`, token, {
        method: "PUT",
        body: JSON.stringify({ role })
      });
      setMembershipMessage(`Member role updated to ${role.toLowerCase()}.`);
      await loadSpaceData();
    } catch (requestError) {
      setMembershipMessage(
        requestError instanceof Error ? requestError.message : "Unable to update membership role."
      );
    }
  }

  async function handleUnban(banId: string) {
    const token = getAuthToken();

    if (!token) {
      return;
    }

    setModerationMessage("Removing ban...");

    try {
      await authorizedRequest(`/api/v1/space/bans/${banId}`, token, {
        method: "DELETE"
      });
      setModerationMessage("Ban removed.");
      await loadSpaceData();
    } catch (requestError) {
      setModerationMessage(
        requestError instanceof Error ? requestError.message : "Unable to remove ban."
      );
    }
  }

  async function handleReviewReport(
    reportId: string,
    status: "RESOLVED" | "DISMISSED",
    removePost = false
  ) {
    const token = getAuthToken();

    if (!token) {
      return;
    }

    setModerationMessage("Reviewing report...");

    try {
      await authorizedRequest(`/api/v1/space/reports/${reportId}/review`, token, {
        method: "PUT",
        body: JSON.stringify({
          status,
          removePost,
          resolution: removePost ? "Removed during moderation review." : "Reviewed by moderator."
        })
      });
      setModerationMessage("Report reviewed.");
      await loadSpaceData();
    } catch (requestError) {
      setModerationMessage(
        requestError instanceof Error ? requestError.message : "Unable to review report."
      );
    }
  }

  async function handleShareEventToSpace(eventId: string, pin = false) {
    const token = getAuthToken();

    if (!token || !activeSpace) {
      setEventMessage("Choose a space before publishing event announcements.");
      return;
    }

    setEventMessage("Publishing event to the space feed...");

    try {
      await authorizedRequest(`/api/v1/space/spaces/${activeSpace.id}/share-event`, token, {
        method: "POST",
        body: JSON.stringify({
          eventId,
          pin
        })
      });
      setEventMessage(pin ? "Event pinned into the space feed." : "Event shared to the space feed.");
      await loadSpaceData();
    } catch (requestError) {
      setEventMessage(
        requestError instanceof Error ? requestError.message : "Unable to publish event to the feed."
      );
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Space</div>
          <h1>Run internal culture, announcements, and community energy from one live feed.</h1>
          <p>
            StepUp Space already supports spaces, posts, reactions, comments, acknowledgements,
            kudos, and now moderation actions for reporting, pinning, removing posts, and banning
            members from the active space.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">
              Back to workspace
            </Link>
            <a className="button button-secondary" href="#space-feed">
              Open live feed
            </a>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <Image src={heroImage} alt="StepUp Space collaboration visual" width={960} height={720} />
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card" id="space-membership">
          <div className="eyebrow">Spaces</div>
          <h2>Active channels</h2>
          <div className="workspace-list">
            {spaces.length ? (
              spaces.map((space) => (
                <button
                  className={`workspace-list-item workspace-list-button${
                    activeSpace?.id === space.id ? " is-active" : ""
                  }`}
                  key={space.id}
                  type="button"
                  onClick={() => setActiveSpaceId(space.id)}
                >
                  <div>
                    <strong>{space.name}</strong>
                    <p>
                      {space.mode} | {space.postCount} posts | {space.memberCount} members
                    </p>
                    <p className="muted">
                      {space.viewerMembershipStatus === "ACTIVE"
                        ? "Member"
                        : space.viewerMembershipStatus === "PENDING"
                          ? "Request pending"
                          : space.viewerCanJoin
                            ? "Not joined"
                            : "Access limited"}
                    </p>
                  </div>
                  <span>#{space.slug}</span>
                </button>
              ))
            ) : (
              <p className="muted">{loading ? "Loading spaces..." : "Create your first space below."}</p>
            )}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Onboarding</div>
          <h2>Community activation</h2>
          <div className="workspace-metrics">
            <div>
              <strong>Pending joins</strong>
              <p>{onboarding?.pendingMemberships ?? 0}</p>
            </div>
            <div>
              <strong>Needs ack</strong>
              <p>{onboarding?.acknowledgements.length ?? 0}</p>
            </div>
            <div>
              <strong>Recommended</strong>
              <p>{onboarding?.recommendedSpaces.length ?? 0}</p>
            </div>
            <div>
              <strong>Approvals</strong>
              <p>{onboarding?.pendingApprovals ?? 0}</p>
            </div>
          </div>
          <div className="workspace-list">
            {onboarding?.acknowledgements.length ? onboarding.acknowledgements.slice(0, 2).map((item) => (
              <div className="workspace-list-item" key={item.id}>
                <div>
                  <strong>{item.space.name}</strong>
                  <p>{item.content}</p>
                </div>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void handleAcknowledge(item.id)}
                >
                  Acknowledge
                </button>
              </div>
            )) : <p className="muted">No pending acknowledgements.</p>}
          </div>
          <div className="workspace-list">
            {onboarding?.recommendedSpaces.length ? onboarding.recommendedSpaces.slice(0, 2).map((space) => (
              <button
                className="workspace-list-item workspace-list-button"
                key={space.id}
                type="button"
                onClick={() => setActiveSpaceId(space.id)}
              >
                <div>
                  <strong>{space.name}</strong>
                  <p>{space.description ?? "Open this space and join the conversation."}</p>
                </div>
                <span>{space.requireApproval ? "Approval" : "Open"}</span>
              </button>
            )) : <p className="muted">No additional space recommendations right now.</p>}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Launch</div>
          <h2>Create a new space</h2>
          <form
            className="auth-form workspace-form"
            action={(formData) => void handleCreateSpace(formData)}
          >
            <label className="field">
              <span>Name</span>
              <input name="name" placeholder="Engineering Weekly" required />
            </label>
            <label className="field">
              <span>Slug</span>
              <input name="slug" placeholder="engineering-weekly" required />
            </label>
            <label className="field">
              <span>Description</span>
              <textarea
                name="description"
                placeholder="Weekly engineering updates and demos."
                rows={3}
              />
            </label>
            <label className="field">
              <span>Mode</span>
              <select name="mode" defaultValue="INTERNAL">
                <option value="INTERNAL">Internal</option>
                <option value="COMMUNITY">Community</option>
              </select>
            </label>
            <label className="checkbox-row">
              <input name="isPublic" type="checkbox" />
              <span>Publicly visible inside the tenant</span>
            </label>
            <label className="checkbox-row">
              <input name="requireApproval" type="checkbox" />
              <span>Require approval for members</span>
            </label>
            {spaceMessage ? <p className="muted">{spaceMessage}</p> : null}
            <button className="button button-secondary" type="submit">
              Create StepUp Space
            </button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Recognition</div>
          <h2>Send kudos</h2>
          <form
            className="auth-form workspace-form"
            action={(formData) => void handleCreateKudos(formData)}
          >
            <label className="field">
              <span>Team member</span>
              <select name="toUserId" defaultValue="">
                <option value="" disabled>
                  Choose a teammate
                </option>
                {directory.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.fullName} ({member.role})
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Badge</span>
              <input name="badge" placeholder="team_player" />
            </label>
            <label className="field">
              <span>Message</span>
              <textarea
                name="message"
                placeholder="Thank you for taking the release across the line."
                rows={3}
                required
              />
            </label>
            {kudosMessage ? <p className="muted">{kudosMessage}</p> : null}
            <button className="button button-secondary" type="submit">
              Share kudos
            </button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Community calendar</div>
          <h2>Upcoming events</h2>
          <div className="workspace-list">
            {eventHighlights.length ? (
              eventHighlights.map((event) => (
                <div className="workspace-list-item" key={event.id}>
                  <div>
                    <strong>{event.name}</strong>
                    <p>
                      {event.location} | {new Date(event.startAt).toLocaleString()}
                    </p>
                    <p>
                      {event.registrationCounts?.total ?? 0} registrations |{" "}
                      {event.seatsRemaining ?? 0} seats remaining
                    </p>
                  </div>
                  <div className="workspace-inline-actions">
                    <span>{event.status}</span>
                    <button
                      className="button button-secondary"
                      type="button"
                      disabled={!activeSpace}
                      onClick={() => void handleShareEventToSpace(event.id)}
                    >
                      Share to feed
                    </button>
                    <button
                      className="button button-secondary"
                      type="button"
                      disabled={!activeSpace}
                      onClick={() => void handleShareEventToSpace(event.id, true)}
                    >
                      Pin in feed
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="muted">No published events yet for this workspace.</p>
            )}
          </div>
          {eventMessage ? <p className="muted">{eventMessage}</p> : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Org chart</div>
          <h2>Leadership and reporting lines</h2>
          <div className="workspace-list">
            {orgChart.length ? (
              orgChart.map((leader) => (
                <div className="workspace-list-item" key={leader.id}>
                  <div>
                    <strong>{leader.fullName}</strong>
                    <p>
                      {leader.title ?? leader.role} | {leader.department ?? "General"}
                    </p>
                    <p>
                      {leader.reports.length
                        ? leader.reports
                            .map((report) =>
                              `${report.fullName} (${report.title ?? report.role}${report.reportCount ? `, ${report.reportCount} reports` : ""})`
                            )
                            .join(" | ")
                        : "No direct reports listed yet."}
                    </p>
                  </div>
                  <span>{leader.reports.length} reports</span>
                </div>
              ))
            ) : (
              <p className="muted">Directory roles and manager links are not populated yet.</p>
            )}
          </div>
        </article>

        <article className="panel auth-card workspace-wide" id="space-feed">
          <div className="workspace-feature">
            <div className="workspace-feature-copy">
              <div className="eyebrow">Live feed</div>
              <h2>{activeSpace ? `Posting in ${activeSpace.name}` : "Choose a space to begin"}</h2>
              <p>
                Share company updates, mandatory announcements, and community momentum with a
                single timeline. Reactions, acknowledgements, and moderation are wired to the live
                API.
              </p>
              <div className="build-chip-grid">
                {["ALL", "PINNED", "ANNOUNCEMENTS", "STORIES", "EVENTS", "MEDIA", "OFFERS", "ONBOARDING"].map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    className={`build-check-chip${feedFilter === filter ? " is-active" : ""}`}
                    onClick={() => setFeedFilter(filter as typeof feedFilter)}
                  >
                    {filter}
                  </button>
                ))}
              </div>
              {activeSpace ? (
                <div className="hero-actions">
                  <button className="button button-secondary" type="button" onClick={() => void handleExportSpace("json")}>
                    Export JSON
                  </button>
                  <button className="button button-secondary" type="button" onClick={() => void handleExportSpace("csv")}>
                    Export CSV
                  </button>
                  {spaceMembers?.viewerMembershipStatus === "ACTIVE" ? (
                    <>
                      <label className="field" style={{ minWidth: "240px" }}>
                        <span>Leave note</span>
                        <input
                          value={membershipAction.leaveNote}
                          onChange={(event) =>
                            setMembershipAction((current) => ({
                              ...current,
                              leaveNote: event.target.value
                            }))
                          }
                          placeholder="Optional context for leaving"
                        />
                      </label>
                      <button className="button button-secondary" type="button" onClick={() => void handleLeaveSpace()}>
                        Leave {activeSpace.name}
                      </button>
                    </>
                  ) : (
                    <>
                      <label className="field" style={{ minWidth: "240px" }}>
                        <span>Join note</span>
                        <input
                          value={membershipAction.note}
                          onChange={(event) =>
                            setMembershipAction((current) => ({
                              ...current,
                              note: event.target.value
                            }))
                          }
                          placeholder={
                            activeSpace.requireApproval
                              ? "Why do you want access?"
                              : "Optional note"
                          }
                        />
                      </label>
                      <button className="button button-secondary" type="button" onClick={() => void handleJoinSpace()}>
                        {activeSpace.requireApproval ? "Request access" : "Join space"}
                      </button>
                    </>
                  )}
                </div>
              ) : null}
              {membershipMessage ? <p className="muted">{membershipMessage}</p> : null}
            </div>
            <div className="workspace-feature-image">
              <Image src={feedImage} alt="StepUp Space feed visual" width={960} height={540} />
            </div>
          </div>

          {activeSpace && spaceReadiness ? (
            <div className="stack-list" style={{ marginBottom: "1.5rem" }}>
              <div className="stack-item">
                <strong>Community readiness</strong>
                <div className="workspace-metrics">
                  <div>
                    <strong>Active members</strong>
                    <p>{spaceReadiness.metrics.activeMembers}</p>
                  </div>
                  <div>
                    <strong>Pending approvals</strong>
                    <p>{spaceReadiness.metrics.pendingMembers}</p>
                  </div>
                  <div>
                    <strong>Open reports</strong>
                    <p>{spaceReadiness.metrics.openReports}</p>
                  </div>
                  <div>
                    <strong>Ack backlog</strong>
                    <p>{spaceReadiness.metrics.requiredAckBacklog}</p>
                  </div>
                </div>
                {spaceReadiness.blockers.length ? (
                  <div className="workspace-list">
                    {spaceReadiness.blockers.map((blocker) => (
                      <div className="workspace-list-item" key={blocker}>
                        <div>
                          <strong>Blocker</strong>
                          <p>{blocker}</p>
                        </div>
                        <span>Fix now</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted">No critical blockers in the active space right now.</p>
                )}
                {spaceReadiness.warnings.length ? (
                  <div className="workspace-list">
                    {spaceReadiness.warnings.map((warning) => (
                      <div className="workspace-list-item" key={warning}>
                        <div>
                          <strong>Watch item</strong>
                          <p>{warning}</p>
                        </div>
                        <span>Monitor</span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              {canManageActiveSpace ? (
                <div className="stack-item">
                  <strong>Moderator ops queue</strong>
                  <div className="workspace-metrics">
                    <div>
                      <strong>Total</strong>
                      <p>{spaceOpsQueue.counts.total}</p>
                    </div>
                    <div>
                      <strong>Critical</strong>
                      <p>{spaceOpsQueue.counts.critical}</p>
                    </div>
                    <div>
                      <strong>High</strong>
                      <p>{spaceOpsQueue.counts.high}</p>
                    </div>
                    <div>
                      <strong>Medium</strong>
                      <p>{spaceOpsQueue.counts.medium}</p>
                    </div>
                  </div>
                  <div className="space-moderation-list">
                    {activeOpsItems.length ? (
                      activeOpsItems.slice(0, 6).map((item) => (
                        <div className="space-report-card" key={item.id}>
                          <div>
                            <strong>{item.title}</strong>
                            <p>
                              {item.space.name} | {item.priority.toUpperCase()} | {item.type.replaceAll("_", " ")}
                            </p>
                            <p>{item.summary}</p>
                            {item.reasons.length ? (
                              <p className="muted">{item.reasons.join(" | ")}</p>
                            ) : null}
                          </div>
                          <div className="space-reactions">
                            <button
                              className="reaction-chip"
                              type="button"
                              onClick={() => focusOpsItem(item)}
                            >
                              {item.actionLabel}
                            </button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="muted">No moderator ops items are open for the active space right now.</p>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          <form
            className="auth-form workspace-form"
            action={(formData) => void handleCreatePost(formData)}
          >
            <div className="hero-actions">
              {spacePostTemplates.map((template) => (
                <button
                  key={template.label}
                  className="button button-secondary"
                  type="button"
                  onClick={() => applyPostTemplate(template)}
                >
                  {template.label}
                </button>
              ))}
            </div>
            <label className="field">
              <span>Post type</span>
              <select
                name="type"
                value={postDraft.type}
                onChange={(event) => setPostDraft((current) => ({ ...current, type: event.target.value }))}
              >
                <option value="TEXT">Text update</option>
                <option value="PHOTO">Photo post</option>
                <option value="LINK">Link preview</option>
                <option value="POLL">Poll</option>
                <option value="STORY">Story</option>
                <option value="DOCUMENT">Document</option>
                <option value="JOB">Job opening</option>
              </select>
            </label>
            <label className="field">
              <span>Content</span>
              <textarea
                name="content"
                placeholder="Share a release update, company note, or customer community prompt."
                rows={4}
                required
                value={postDraft.content}
                onChange={(event) => setPostDraft((current) => ({ ...current, content: event.target.value }))}
              />
            </label>
            <label className="field">
              <span>Tags</span>
              <input
                name="tags"
                placeholder="announcements, release, culture, onboarding, event"
                value={postDraft.tags}
                onChange={(event) => setPostDraft((current) => ({ ...current, tags: event.target.value }))}
              />
            </label>
            <label className="field">
              <span>Visibility lane</span>
              <select
                name="visibility"
                value={postDraft.visibility}
                onChange={(event) => setPostDraft((current) => ({ ...current, visibility: event.target.value }))}
              >
                <option value="ALL">All members</option>
                <option value="INTERNAL">Internal focus</option>
                <option value="SUPPORTERS">Supporter / premium lane</option>
              </select>
            </label>
            <label className="field">
              <span>Media URLs</span>
              <textarea
                name="mediaUrls"
                rows={3}
                placeholder="One media or document URL per line"
                value={postDraft.mediaUrls}
                onChange={(event) => setPostDraft((current) => ({ ...current, mediaUrls: event.target.value }))}
              />
            </label>
            {postDraft.type === "LINK" ? (
              <>
                <label className="field">
                  <span>Link URL</span>
                  <input
                    name="linkUrl"
                    placeholder="https://example.com/story"
                    value={postDraft.linkUrl}
                    onChange={(event) => setPostDraft((current) => ({ ...current, linkUrl: event.target.value }))}
                  />
                </label>
                <label className="field">
                  <span>Link title</span>
                  <input
                    name="linkTitle"
                    placeholder="Story or offer title"
                    value={postDraft.linkTitle}
                    onChange={(event) => setPostDraft((current) => ({ ...current, linkTitle: event.target.value }))}
                  />
                </label>
                <label className="field">
                  <span>Link description</span>
                  <textarea
                    name="linkDescription"
                    rows={2}
                    value={postDraft.linkDescription}
                    onChange={(event) => setPostDraft((current) => ({ ...current, linkDescription: event.target.value }))}
                  />
                </label>
                <label className="field">
                  <span>Link image</span>
                  <input
                    name="linkImage"
                    placeholder="https://..."
                    value={postDraft.linkImage}
                    onChange={(event) => setPostDraft((current) => ({ ...current, linkImage: event.target.value }))}
                  />
                </label>
              </>
            ) : null}
            {postDraft.type === "POLL" ? (
              <label className="field">
                <span>Poll options</span>
                <textarea
                  name="pollOptions"
                  rows={3}
                  placeholder="One option per line"
                  value={postDraft.pollOptions}
                  onChange={(event) => setPostDraft((current) => ({ ...current, pollOptions: event.target.value }))}
                />
              </label>
            ) : null}
            <div className="workspace-checks">
              <label className="checkbox-row">
                <input
                  name="isAnnouncement"
                  type="checkbox"
                  checked={postDraft.isAnnouncement}
                  onChange={(event) =>
                    setPostDraft((current) => ({ ...current, isAnnouncement: event.target.checked }))
                  }
                />
                <span>Mark as announcement</span>
              </label>
              <label className="checkbox-row">
                <input
                  name="requiresAck"
                  type="checkbox"
                  checked={postDraft.requiresAck}
                  onChange={(event) =>
                    setPostDraft((current) => ({ ...current, requiresAck: event.target.checked }))
                  }
                />
                <span>Require acknowledgement</span>
              </label>
            </div>
            {postMessage ? <p className="muted">{postMessage}</p> : null}
            {!canPublishInActiveSpace && activeSpace ? (
              <p className="muted">
                {activeSpace.requireApproval
                  ? "Join approval is required before you can post or react in this space."
                  : "Join this space before posting."}
              </p>
            ) : null}
            <button className="button button-primary" type="submit" disabled={!activeSpace || !canPublishInActiveSpace}>
              Publish to feed
            </button>
          </form>

          <div className="stack-item">
            <strong>Community economics and signals</strong>
            <div className="workspace-metrics">
              <div>
                <strong>Stories</strong>
                <p>{communitySignals.stories}</p>
              </div>
              <div>
                <strong>Media</strong>
                <p>{communitySignals.media}</p>
              </div>
              <div>
                <strong>Offers</strong>
                <p>{communitySignals.offers}</p>
              </div>
              <div>
                <strong>Ack posts</strong>
                <p>{communitySignals.acknowledgements}</p>
              </div>
            </div>
            <div className="workspace-list">
              <div className="workspace-list-item">
                <div>
                  <strong>Supporter tier</strong>
                  <p>Early event access, private Q&A threads, and priority moderator responses.</p>
                </div>
                <span>Membership</span>
              </div>
              <div className="workspace-list-item">
                <div>
                  <strong>Sponsored story slots</strong>
                  <p>Feature community stories, launch updates, or partner announcements in the feed.</p>
                </div>
                <span>Sponsor</span>
              </div>
            </div>
          </div>

          <div className="space-feed">
            {visibleFeed.length ? (
              visibleFeed.map((post) => (
                <article className="space-post" key={post.id}>
                  <div className="space-post-head">
                    <div>
                      <strong>{post.author?.fullName ?? "Unknown author"}</strong>
                      <p>
                        {post.space.name} | {new Date(post.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="space-post-flags">
                      {post.isPinned ? <span>Pinned</span> : null}
                      {post.isAnnouncement ? <span>Announcement</span> : null}
                      {post.visibility !== "ALL" ? <span>{post.visibility}</span> : null}
                      <span>{post.type}</span>
                    </div>
                  </div>
                  <p className="space-post-body">{post.content}</p>
                  {post.linkMeta ? (
                    <a className="workspace-list-item" href={post.linkMeta.url} target="_blank" rel="noreferrer">
                      <div>
                        <strong>{post.linkMeta.title}</strong>
                        <p>{post.linkMeta.description ?? post.linkMeta.url}</p>
                      </div>
                      <span>Open</span>
                    </a>
                  ) : null}
                  {post.mediaUrls.length ? (
                    <div className="workspace-list">
                      {post.mediaUrls.map((url) => (
                        <a className="workspace-list-item" href={url} key={`${post.id}-${url}`} target="_blank" rel="noreferrer">
                          <div>
                            <strong>Media attachment</strong>
                            <p>{url}</p>
                          </div>
                          <span>View</span>
                        </a>
                      ))}
                    </div>
                  ) : null}
                  {post.pollOptions?.length ? (
                    <div className="workspace-list">
                      {post.pollOptions.map((option) => (
                        <div className="workspace-list-item" key={`${post.id}-${option.id}`}>
                          <div>
                            <strong>{option.text}</strong>
                            <p>Community poll option</p>
                          </div>
                          <div className="workspace-inline-actions">
                            <span>{option.votes}</span>
                            <button
                              className="button button-secondary"
                              type="button"
                              disabled={!canPublishInActiveSpace}
                              onClick={() => void handlePollVote(post.id, option.id)}
                            >
                              Vote
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {post.tags.length ? (
                    <div className="space-tags">
                      {post.tags.map((tag) => (
                        <span key={`${post.id}-${tag}`}>#{tag}</span>
                      ))}
                    </div>
                  ) : null}
                  <div className="space-reactions">
                    {REACTIONS.map((emoji) => (
                      <button
                        className="reaction-chip"
                        key={`${post.id}-${emoji}`}
                        type="button"
                        disabled={!canPublishInActiveSpace}
                        onClick={() => void handleReaction(post.id, emoji)}
                      >
                        {emoji} {post.reactions[emoji]?.length ?? 0}
                      </button>
                    ))}
                    {post.requiresAck ? (
                      <button
                        className="reaction-chip acknowledge-chip"
                        type="button"
                        disabled={!canPublishInActiveSpace}
                        onClick={() => void handleAcknowledge(post.id)}
                      >
                        Acknowledge {post.acknowledgements.length}
                      </button>
                    ) : null}
                    <button
                      className="reaction-chip"
                      type="button"
                      disabled={!canPublishInActiveSpace}
                      onClick={() => void handleReport(post.id)}
                    >
                      Report
                    </button>
                    <button
                      className="reaction-chip"
                      type="button"
                      disabled={!canManageActiveSpace}
                      onClick={() => void handlePin(post.id, post.isPinned)}
                    >
                      {post.isPinned ? "Unpin" : "Pin"}
                    </button>
                    <button
                      className="reaction-chip reaction-chip-danger"
                      type="button"
                      disabled={!canManageActiveSpace}
                      onClick={() => void handleDeletePost(post.id)}
                    >
                      Delete
                    </button>
                  </div>
                  <div className="space-comments">
                    {post.comments.length ? (
                      post.comments.map((comment) => (
                        <div className="space-comment" key={comment.id}>
                          <strong>{comment.author?.fullName ?? "Unknown teammate"}</strong>
                          <p>{comment.content}</p>
                        </div>
                      ))
                    ) : (
                      <p className="muted">No comments yet.</p>
                    )}
                  </div>
                  <form
                    className="auth-form workspace-form"
                    action={(formData) => void handleCreateComment(post.id, formData)}
                  >
                    <label className="field">
                      <span>Add comment</span>
                      <textarea
                        name="content"
                        placeholder="Add context, thanks, or a follow-up note."
                        rows={2}
                        required
                      />
                    </label>
                    <button className="button button-secondary" type="submit" disabled={!canPublishInActiveSpace}>
                      Comment
                    </button>
                  </form>
                </article>
              ))
            ) : (
              <p className="muted">{loading ? "Loading feed..." : "No posts match this feed view yet."}</p>
            )}
          </div>
          {commentMessage ? <p className="muted">{commentMessage}</p> : null}
          {moderationMessage ? <p className="muted">{moderationMessage}</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Membership</div>
          <h2>{activeSpace ? `${activeSpace.name} members` : "Choose a space"}</h2>
          <div className="workspace-list">
            {spaceMembers?.members.length ? (
              spaceMembers.members.slice(0, 8).map((member) => (
                <div className="workspace-list-item" key={member.id}>
                  <div>
                    <strong>{member.user?.fullName ?? "Unknown member"}</strong>
                    <p>
                      {member.role} | {member.user?.role ?? "workspace user"}
                    </p>
                    {member.note ? <p className="muted">{member.note}</p> : null}
                  </div>
                  <div className="workspace-inline-actions">
                    <span>{member.role}</span>
                    {spaceMembers.canModerate ? (
                      <>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleUpdateMembershipRole(member.id, "MEMBER")}
                        >
                          Member
                        </button>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleUpdateMembershipRole(member.id, "SUPPORTER")}
                        >
                          Supporter
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
              ))
            ) : (
              <p className="muted">
                {activeSpace ? "No approved members recorded yet." : "Select a space to view members."}
              </p>
            )}
          </div>
          {spaceMembers?.canModerate && spaceMembers.pending.length ? (
            <>
              <h3>Pending requests</h3>
              <div className="space-moderation-list">
                {spaceMembers.pending.map((membership) => (
                  <div className="space-report-card" key={membership.id}>
                    <div>
                      <strong>{membership.user?.fullName ?? "Unknown member"}</strong>
                      <p>{membership.user?.email ?? "No email"}</p>
                      {membership.note ? <p className="muted">{membership.note}</p> : null}
                    </div>
                    <div className="space-reactions">
                      <button
                        className="reaction-chip"
                        type="button"
                        onClick={() => void handleReviewMembership(membership.id, "ACTIVE")}
                      >
                        Approve
                      </button>
                      <button
                        className="reaction-chip reaction-chip-danger"
                        type="button"
                        onClick={() => void handleReviewMembership(membership.id, "REJECTED")}
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </article>

        {canManageActiveSpace ? (
          <article className="panel auth-card" id="space-review-queue">
            <div className="eyebrow">Moderation</div>
            <h2>Ban a member from the active space</h2>
            <form
              className="auth-form workspace-form"
              action={(formData) => void handleBanMember(formData)}
            >
              <label className="field">
                <span>Member</span>
                <select name="userId" defaultValue="">
                  <option value="" disabled>
                    Choose a teammate
                  </option>
                  {directory.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.fullName} ({member.role})
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Reason</span>
                <textarea
                  name="reason"
                  placeholder="Explain why this member is being removed from the active space."
                  rows={3}
                />
              </label>
              <button className="button button-secondary" type="submit" disabled={!activeSpace}>
                Ban from {activeSpace?.name ?? "space"}
              </button>
            </form>

            <div className="space-moderation-list">
              {activeBans.length ? (
                activeBans.slice(0, 6).map((ban) => (
                  <div className="workspace-list-item" key={ban.id}>
                  <div>
                    <strong>{ban.user?.fullName ?? "Unknown teammate"}</strong>
                    <p>
                      {ban.space.name} | by {ban.bannedBy?.fullName ?? "moderator"}
                    </p>
                    {ban.reason ? <p className="muted">{ban.reason}</p> : null}
                  </div>
                  <div className="stack-list">
                    <span>{new Date(ban.createdAt).toLocaleDateString()}</span>
                    <button
                      className="reaction-chip"
                      type="button"
                      onClick={() => void handleUnban(ban.id)}
                    >
                      Unban
                    </button>
                  </div>
                </div>
              ))
              ) : (
                <p className="muted">No bans recorded for the current moderation view.</p>
              )}
            </div>
          </article>
        ) : null}

        {canManageActiveSpace ? (
          <article className="panel auth-card">
            <div className="eyebrow">Review queue</div>
            <h2>Reported posts</h2>
            <div className="space-moderation-list">
              {activeReports.length ? (
                activeReports.map((report) => (
                  <div className="space-report-card" key={report.id}>
                    <div>
                      <strong>{report.post.author?.fullName ?? "Unknown author"}</strong>
                      <p>
                        {report.reason} | {report.status} | {new Date(report.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <p className="space-post-body">{report.post.content}</p>
                    <p className="muted">
                      Reported by {report.reporter?.fullName ?? "workspace member"} in{" "}
                      {report.post.space.name}
                    </p>
                    {report.details ? <p className="muted">{report.details}</p> : null}
                    <div className="space-reactions">
                      <button
                        className="reaction-chip reaction-chip-danger"
                        type="button"
                        onClick={() => void handleReviewReport(report.id, "RESOLVED", true)}
                      >
                        Remove post
                      </button>
                      <button
                        className="reaction-chip"
                        type="button"
                        onClick={() => void handleReviewReport(report.id, "DISMISSED")}
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="muted">No open reports right now.</p>
              )}
            </div>
          </article>
        ) : null}

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Recognition stream</div>
          <h2>Recent public kudos</h2>
          <div className="workspace-list">
            {kudos.length ? (
              kudos.map((item) => (
                <div className="workspace-list-item" key={item.id}>
                  <div>
                    <strong>
                      {item.fromUser?.fullName ?? "Someone"} -&gt;{" "}
                      {item.toUser?.fullName ?? "teammate"}
                    </strong>
                    <p>{item.message}</p>
                  </div>
                  <span>{item.badge ?? "kudos"}</span>
                </div>
              ))
            ) : (
              <p className="muted">{loading ? "Loading kudos..." : "No public kudos yet."}</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
