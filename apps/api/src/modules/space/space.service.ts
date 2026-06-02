import { UserRole } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  BanMemberInput,
  CreateCommentInput,
  CreateKudosInput,
  ExportSpaceQueryInput,
  LeaveMembershipInput,
  CreatePostInput,
  CreateSpaceInput,
  ModeratePostInput,
  ReactToPostInput,
  RequestMembershipInput,
  ReviewMembershipInput,
  ShareEventToSpaceInput,
  UpdateMembershipRoleInput,
  VoteOnPollInput,
  ReportPostInput,
  ReviewReportInput,
} from "./space.schema";

function stringifyExportValue(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean")
    return String(value);
  return JSON.stringify(value);
}

function toCsv(rows: Array<Record<string, unknown>>) {
  if (!rows.length) return "";
  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>()),
  );
  const escape = (value: unknown) =>
    `"${stringifyExportValue(value).replace(/"/g, '""')}"`;
  return [
    headers.join(","),
    ...rows.map((row) =>
      headers.map((header) => escape(row[header])).join(","),
    ),
  ].join("\n");
}

function asRecord(value: unknown): Record<string, string[]> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, current]) => [
      key,
      Array.isArray(current)
        ? current.filter((item): item is string => typeof item === "string")
        : [],
    ]),
  );
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === "string");
}

function asPollOptions(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter(
      (item): item is { id?: unknown; text?: unknown; votes?: unknown } =>
        Boolean(item) && typeof item === "object",
    )
    .map((item) => ({
      id: typeof item.id === "string" ? item.id : "",
      text: typeof item.text === "string" ? item.text : "",
      votes:
        typeof item.votes === "number" ? item.votes : Number(item.votes ?? 0),
    }))
    .filter((item) => item.id.length > 0 && item.text.length > 0);
}

function isWorkspaceModerator(role: string) {
  return role === UserRole.OWNER || role === UserRole.ADMIN;
}

function mapMembershipStatus(
  space: { isPublic: boolean; requireApproval: boolean; mode: string },
  membership?: { status: string; role: string } | null,
) {
  const membershipStatus = membership?.status ?? null;

  return {
    membershipStatus,
    membershipRole: membership?.role ?? null,
    canJoin: !membershipStatus && (space.isPublic || space.mode === "INTERNAL"),
    pendingApproval: membershipStatus === "PENDING",
    canPost:
      membershipStatus === "ACTIVE" ||
      (space.mode === "INTERNAL" && !space.requireApproval),
  };
}

async function ensureNotBanned(
  tenantId: string,
  spaceId: string,
  userId: string,
) {
  const ban = await prisma.spaceBan.findFirst({
    where: {
      tenantId,
      spaceId,
      userId,
    },
  });

  if (ban) {
    throw new Error("You are banned from this space.");
  }
}

async function ensureCanParticipate(session: RequestSession, spaceId: string) {
  const space = await prisma.communitySpace.findFirst({
    where: {
      id: spaceId,
      tenantId: session.tenant.id,
    },
  });

  if (!space) {
    throw new Error("Space not found.");
  }

  await ensureNotBanned(session.tenant.id, space.id, session.user.id);

  if (isWorkspaceModerator(session.user.role)) {
    return space;
  }

  if (space.mode === "INTERNAL" && !space.requireApproval) {
    return space;
  }

  const membership = await prisma.spaceMember.findUnique({
    where: {
      spaceId_userId: {
        spaceId: space.id,
        userId: session.user.id,
      },
    },
  });

  if (membership?.status === "ACTIVE") {
    return space;
  }

  if (membership?.status === "PENDING") {
    throw new Error("Membership approval is still pending.");
  }

  throw new Error("Join this space before participating.");
}

function canModerateSpace(session: RequestSession) {
  return (
    session.user.role === UserRole.OWNER || session.user.role === UserRole.ADMIN
  );
}

function canViewPostVisibility(input: {
  visibility: string | null | undefined;
  membershipRole?: string | null;
  isModerator: boolean;
}) {
  if (input.isModerator) {
    return true;
  }

  if (
    !input.visibility ||
    input.visibility === "ALL" ||
    input.visibility === "INTERNAL"
  ) {
    return true;
  }

  if (input.visibility === "SUPPORTERS") {
    return (
      input.membershipRole === "SUPPORTER" ||
      input.membershipRole === "MODERATOR"
    );
  }

  return true;
}

function normalizeSearchText(value: string | null | undefined) {
  return (value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenizeSearchText(value: string | null | undefined) {
  return normalizeSearchText(value)
    .split(" ")
    .filter((token) => token.length >= 3);
}

async function getSpaceOrThrow(session: RequestSession, spaceId: string) {
  const space = await prisma.communitySpace.findFirst({
    where: {
      id: spaceId,
      tenantId: session.tenant.id,
    },
  });

  if (!space) {
    throw new Error("Space not found.");
  }

  return space;
}

async function getMembership(spaceId: string, userId: string) {
  return prisma.spaceMember.findUnique({
    where: {
      spaceId_userId: {
        spaceId,
        userId,
      },
    },
  });
}

async function ensureCanContribute(session: RequestSession, spaceId: string) {
  const space = await getSpaceOrThrow(session, spaceId);
  await ensureNotBanned(session.tenant.id, space.id, session.user.id);

  if (canModerateSpace(session)) {
    return space;
  }

  if (space.mode === "INTERNAL" && !space.requireApproval) {
    return space;
  }

  const membership = await getMembership(space.id, session.user.id);

  if (membership?.status === "ACTIVE") {
    return space;
  }

  if (membership?.status === "PENDING") {
    throw new Error("Membership approval is required for this space.");
  }

  throw new Error("Join this space first.");
}

function differenceInDays(from: Date, to = new Date()) {
  return Math.max(
    0,
    Math.floor((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)),
  );
}

function asDate(value: Date | string | null | undefined) {
  if (!value) {
    return null;
  }

  return value instanceof Date ? value : new Date(value);
}

type SpaceOpsPriority = "critical" | "high" | "medium";

function rankPriority(priority: SpaceOpsPriority) {
  if (priority === "critical") return 0;
  if (priority === "high") return 1;
  return 2;
}

export const spaceService = {
  async exportData(session: RequestSession, query: ExportSpaceQueryInput) {
    const [spaces, directory, kudos, moderation, onboarding, feed, members] =
      await Promise.all([
        this.listSpaces(session),
        this.listDirectory(session),
        this.listKudos(session),
        this.getModerationDashboard(session, query.spaceId),
        this.getOnboardingSummary(session),
        this.getFeed(session, {
          spaceId: query.spaceId,
          announcementsOnly: false,
        }).catch(() => []),
        query.spaceId
          ? this.listMembers(session, query.spaceId).catch(() => null)
          : Promise.resolve(null),
      ]);

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: {
          spaces,
          directory,
          kudos,
          moderation,
          onboarding,
          feed,
          members,
        },
      };
    }

    const rows = [
      ...spaces.map((space: any) => ({
        section: "space",
        id: space.id,
        name: space.name,
        slug: space.slug,
        mode: space.mode,
        status: space.viewerMembershipStatus ?? "",
        count: space.memberCount,
        detail: `${space.postCount} posts`,
      })),
      ...feed.slice(0, 50).map((post: any) => ({
        section: "feed",
        id: post.id,
        name: post.space?.name ?? "",
        slug: post.space?.slug ?? "",
        mode: post.type,
        status: post.visibility,
        count: post.comments?.length ?? 0,
        detail: post.content.slice(0, 160),
      })),
      ...moderation.reports.slice(0, 50).map((report: any) => ({
        section: "report",
        id: report.id,
        name: report.post?.space?.name ?? "",
        slug: report.post?.space?.slug ?? "",
        mode: report.reason,
        status: report.status,
        count: "",
        detail: report.post?.content?.slice(0, 160) ?? "",
      })),
      ...kudos.slice(0, 50).map((item: any) => ({
        section: "kudos",
        id: item.id,
        name: item.toUser?.fullName ?? "",
        slug: item.badge ?? "",
        mode: "PUBLIC",
        status: "",
        count: "",
        detail: item.message,
      })),
    ];

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows),
    };
  },

  async getOpsQueue(session: RequestSession, spaceId?: string) {
    const [spaces, memberships, posts, reports] = await Promise.all([
      prisma.communitySpace.findMany({
        where: {
          tenantId: session.tenant.id,
          ...(spaceId ? { id: spaceId } : {}),
        },
        orderBy: [{ name: "asc" }],
      }),
      prisma.spaceMember.findMany({
        where: {
          tenantId: session.tenant.id,
          ...(spaceId ? { spaceId } : {}),
        },
        orderBy: [{ createdAt: "asc" }],
      }),
      prisma.socialPost.findMany({
        where: {
          tenantId: session.tenant.id,
          ...(spaceId ? { spaceId } : {}),
        },
        orderBy: [{ createdAt: "desc" }],
      }),
      prisma.socialPostReport.findMany({
        where: {
          tenantId: session.tenant.id,
          ...(spaceId
            ? {
                post: {
                  spaceId,
                },
              }
            : {}),
        },
        include: {
          post: {
            include: {
              space: true,
            },
          },
        },
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      }),
    ]);

    const spaceMap = new Map(spaces.map((space) => [space.id, space]));
    const membershipsBySpace = new Map<string, typeof memberships>();
    const postsBySpace = new Map<string, typeof posts>();

    for (const membership of memberships) {
      const bucket = membershipsBySpace.get(membership.spaceId) ?? [];
      bucket.push(membership);
      membershipsBySpace.set(membership.spaceId, bucket);
    }

    for (const post of posts) {
      const bucket = postsBySpace.get(post.spaceId) ?? [];
      bucket.push(post);
      postsBySpace.set(post.spaceId, bucket);
    }

    const items: Array<{
      id: string;
      type: string;
      priority: SpaceOpsPriority;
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
      createdAt?: Date | null;
    }> = [];

    for (const report of reports) {
      if (report.status !== "OPEN") {
        continue;
      }

      items.push({
        id: `report-${report.id}`,
        type: "REPORT",
        priority: "critical",
        title: "Moderation review needed",
        summary: `A reported post in ${report.post.space.name} needs moderator review.`,
        reasons: [
          report.reason,
          report.details ?? "No extra details provided.",
        ].filter(Boolean),
        actionLabel: "Review report",
        space: {
          id: report.post.space.id,
          name: report.post.space.name,
          slug: report.post.space.slug,
        },
        entityId: report.id,
        createdAt: report.createdAt,
      });
    }

    for (const space of spaces) {
      const spaceMemberships = membershipsBySpace.get(space.id) ?? [];
      const activeMembers = spaceMemberships.filter(
        (membership) => membership.status === "ACTIVE",
      );
      const pendingMembers = spaceMemberships.filter(
        (membership) => membership.status === "PENDING",
      );
      const supporterCount = activeMembers.filter(
        (membership) => membership.role === "SUPPORTER",
      ).length;
      const spacePosts = postsBySpace.get(space.id) ?? [];
      const pinnedAnnouncements = spacePosts.filter(
        (post) => post.isPinned && post.isAnnouncement,
      );
      const recentPosts = spacePosts
        .slice()
        .sort(
          (left, right) =>
            asDate(right.createdAt)!.getTime() -
            asDate(left.createdAt)!.getTime(),
        );
      const latestPostDate = recentPosts[0]
        ? asDate(recentPosts[0].createdAt)
        : null;
      const staleDays = latestPostDate
        ? differenceInDays(latestPostDate)
        : null;
      const acknowledgementBacklog = spacePosts
        .filter((post) => post.requiresAck)
        .map((post) => {
          const acknowledged = new Set(asStringArray(post.acknowledgements));
          const pending = activeMembers.filter(
            (membership) => !acknowledged.has(membership.userId),
          ).length;
          return {
            post,
            pending,
          };
        })
        .filter((item) => item.pending > 0)
        .sort((left, right) => right.pending - left.pending);

      for (const membership of pendingMembers.slice(0, 5)) {
        items.push({
          id: `membership-${membership.id}`,
          type: "MEMBERSHIP_APPROVAL",
          priority: "high",
          title: "Membership request waiting",
          summary: `${space.name} has a member request waiting for approval.`,
          reasons: [
            membership.note ?? "No join note provided.",
            `Waiting ${differenceInDays(membership.createdAt)} day(s) for review.`,
          ],
          actionLabel: "Review member",
          space: {
            id: space.id,
            name: space.name,
            slug: space.slug,
          },
          entityId: membership.id,
          createdAt: membership.createdAt,
        });
      }

      if (!pinnedAnnouncements.length) {
        items.push({
          id: `space-rules-${space.id}`,
          type: "SPACE_READINESS",
          priority: "high",
          title: "Pinned community guidance missing",
          summary: `${space.name} does not have a pinned announcement or welcome post.`,
          reasons: [
            "Pin a welcome, rules, or onboarding post so new members know how to participate.",
          ],
          actionLabel: "Pin guidance",
          space: {
            id: space.id,
            name: space.name,
            slug: space.slug,
          },
          entityId: space.id,
          createdAt: space.createdAt,
        });
      }

      if (space.mode === "COMMUNITY" && supporterCount === 0) {
        items.push({
          id: `space-supporters-${space.id}`,
          type: "SPACE_GROWTH",
          priority: "medium",
          title: "Supporter tier is inactive",
          summary: `${space.name} has no supporter members yet.`,
          reasons: [
            "Promote supporter offers or convert engaged members into supporters.",
          ],
          actionLabel: "Promote supporter plan",
          space: {
            id: space.id,
            name: space.name,
            slug: space.slug,
          },
          entityId: space.id,
          createdAt: latestPostDate ?? space.createdAt,
        });
      }

      if (staleDays !== null && staleDays >= 21) {
        items.push({
          id: `space-stale-${space.id}`,
          type: "STALE_FEED",
          priority: staleDays >= 45 ? "high" : "medium",
          title: "Community feed is stale",
          summary: `${space.name} has not had a fresh post recently.`,
          reasons: [`Last post was ${staleDays} day(s) ago.`],
          actionLabel: "Publish update",
          space: {
            id: space.id,
            name: space.name,
            slug: space.slug,
          },
          entityId: space.id,
          createdAt: latestPostDate ?? space.createdAt,
        });
      }

      for (const backlog of acknowledgementBacklog.slice(0, 3)) {
        items.push({
          id: `ack-${backlog.post.id}`,
          type: "ACKNOWLEDGEMENT_BACKLOG",
          priority: backlog.pending >= 5 ? "high" : "medium",
          title: "Acknowledgement follow-up needed",
          summary: `${backlog.pending} member(s) still need to acknowledge a required post in ${space.name}.`,
          reasons: [backlog.post.content.slice(0, 160)],
          actionLabel: "Review acknowledgement post",
          space: {
            id: space.id,
            name: space.name,
            slug: space.slug,
          },
          entityId: backlog.post.id,
          createdAt: backlog.post.createdAt,
        });
      }
    }

    items.sort((left, right) => {
      const priorityDiff =
        rankPriority(left.priority) - rankPriority(right.priority);
      if (priorityDiff !== 0) {
        return priorityDiff;
      }

      return (
        (asDate(right.createdAt)?.getTime() ?? 0) -
        (asDate(left.createdAt)?.getTime() ?? 0)
      );
    });

    return {
      counts: {
        total: items.length,
        critical: items.filter((item) => item.priority === "critical").length,
        high: items.filter((item) => item.priority === "high").length,
        medium: items.filter((item) => item.priority === "medium").length,
      },
      items: items.slice(0, 20),
    };
  },

  async getSpaceReadiness(session: RequestSession, spaceId: string) {
    const space = await getSpaceOrThrow(session, spaceId);
    const [memberships, posts, reports] = await Promise.all([
      prisma.spaceMember.findMany({
        where: {
          tenantId: session.tenant.id,
          spaceId: space.id,
        },
        orderBy: [{ createdAt: "asc" }],
      }),
      prisma.socialPost.findMany({
        where: {
          tenantId: session.tenant.id,
          spaceId: space.id,
        },
        orderBy: [{ createdAt: "desc" }],
      }),
      prisma.socialPostReport.findMany({
        where: {
          tenantId: session.tenant.id,
          status: "OPEN",
          post: {
            spaceId: space.id,
          },
        },
      }),
    ]);

    const activeMembers = memberships.filter(
      (membership) => membership.status === "ACTIVE",
    );
    const pendingMembers = memberships.filter(
      (membership) => membership.status === "PENDING",
    );
    const supporters = activeMembers.filter(
      (membership) => membership.role === "SUPPORTER",
    ).length;
    const pinnedAnnouncements = posts.filter(
      (post) => post.isPinned && post.isAnnouncement,
    );
    const storyPosts = posts.filter((post) => post.type === "STORY").length;
    const recentPost = posts[0] ?? null;
    const lastActivityDays = recentPost
      ? differenceInDays(recentPost.createdAt)
      : null;
    const ackBacklog = posts
      .filter((post) => post.requiresAck)
      .map((post) => {
        const acknowledgements = new Set(asStringArray(post.acknowledgements));
        return activeMembers.filter(
          (membership) => !acknowledgements.has(membership.userId),
        ).length;
      })
      .reduce((total, current) => total + current, 0);

    const blockers: string[] = [];
    const warnings: string[] = [];

    if (!pinnedAnnouncements.length) {
      blockers.push(
        "Pin a welcome or rules announcement so members have clear participation guidance.",
      );
    }

    if (reports.length > 0) {
      blockers.push(
        `${reports.length} open moderation report(s) still need review.`,
      );
    }

    if (space.requireApproval && pendingMembers.length > 0) {
      blockers.push(
        `${pendingMembers.length} membership request(s) are waiting for approval.`,
      );
    }

    if (ackBacklog > 0) {
      warnings.push(
        `${ackBacklog} acknowledgement action(s) are still pending across required posts.`,
      );
    }

    if (lastActivityDays === null) {
      warnings.push("No community posts have been published yet.");
    } else if (lastActivityDays >= 14) {
      warnings.push(`The feed has been quiet for ${lastActivityDays} day(s).`);
    }

    if (space.mode === "COMMUNITY" && supporters === 0) {
      warnings.push("No supporter members are active in this community yet.");
    }

    if (!storyPosts) {
      warnings.push(
        "No story posts have been published yet to build community memory.",
      );
    }

    return {
      space: {
        id: space.id,
        name: space.name,
        slug: space.slug,
        mode: space.mode,
        isPublic: space.isPublic,
        requireApproval: space.requireApproval,
        memberCount: space.memberCount,
        postCount: space.postCount,
      },
      blockers,
      warnings,
      metrics: {
        activeMembers: activeMembers.length,
        pendingMembers: pendingMembers.length,
        supporters,
        pinnedAnnouncements: pinnedAnnouncements.length,
        openReports: reports.length,
        requiredAckBacklog: ackBacklog,
        storyPosts,
        lastActivityDays,
      },
    };
  },

  async listDirectory(session: RequestSession) {
    return prisma.user.findMany({
      where: {
        tenantId: session.tenant.id,
        isActive: true,
      },
      orderBy: { fullName: "asc" },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        title: true,
        department: true,
        managerId: true,
      },
    });
  },

  async getOnboardingSummary(session: RequestSession) {
    const [spaces, memberships, posts, currentUser] = await Promise.all([
      prisma.communitySpace.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: [{ mode: "asc" }, { name: "asc" }],
      }),
      prisma.spaceMember.findMany({
        where: {
          tenantId: session.tenant.id,
          userId: session.user.id,
        },
        select: {
          id: true,
          spaceId: true,
          status: true,
          role: true,
        },
      }),
      prisma.socialPost.findMany({
        where: {
          tenantId: session.tenant.id,
          requiresAck: true,
        },
        include: {
          space: true,
        },
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
        take: 40,
      }),
      prisma.user.findFirst({
        where: {
          tenantId: session.tenant.id,
          id: session.user.id,
        },
        select: {
          department: true,
          title: true,
          fullName: true,
        },
      }),
    ]);

    const membershipMap = new Map(
      memberships.map((membership) => [membership.spaceId, membership]),
    );
    const joinedSpaceIds = new Set(
      memberships
        .filter((membership) => membership.status === "ACTIVE")
        .map((membership) => membership.spaceId),
    );
    const pendingMemberships = memberships.filter(
      (membership) => membership.status === "PENDING",
    ).length;
    const pendingApprovals = canModerateSpace(session)
      ? await prisma.spaceMember.count({
          where: {
            tenantId: session.tenant.id,
            status: "PENDING",
          },
        })
      : 0;

    const acknowledgementItems = posts
      .filter((post) => {
        if (
          !joinedSpaceIds.has(post.spaceId) &&
          !(post.space.mode === "INTERNAL" && !post.space.requireApproval)
        ) {
          return false;
        }

        return !asStringArray(post.acknowledgements).includes(session.user.id);
      })
      .slice(0, 6)
      .map((post) => ({
        id: post.id,
        content: post.content,
        createdAt: post.createdAt,
        space: {
          id: post.space.id,
          name: post.space.name,
          slug: post.space.slug,
        },
      }));

    const userProfile = currentUser as {
      department?: string | null;
      title?: string | null;
      fullName?: string | null;
    } | null;

    const profileTokens = Array.from(
      new Set([
        ...tokenizeSearchText(userProfile?.department),
        ...tokenizeSearchText(userProfile?.title),
        ...tokenizeSearchText(userProfile?.fullName ?? session.user.fullName),
      ]),
    );

    const recommendedSpaces = spaces
      .filter((space) => {
        const membership = membershipMap.get(space.id);
        if (
          membership?.status === "ACTIVE" ||
          membership?.status === "PENDING"
        ) {
          return false;
        }

        return space.isPublic || space.mode === "INTERNAL";
      })
      .map((space) => {
        const searchable = normalizeSearchText(
          `${space.name} ${space.description ?? ""} ${space.slug}`,
        );
        const score = profileTokens.reduce(
          (total, token) => total + (searchable.includes(token) ? 1 : 0),
          0,
        );

        return {
          id: space.id,
          name: space.name,
          slug: space.slug,
          description: space.description,
          mode: space.mode,
          requireApproval: space.requireApproval,
          isPublic: space.isPublic,
          score,
        };
      })
      .sort(
        (left, right) =>
          right.score - left.score || left.name.localeCompare(right.name),
      )
      .slice(0, 5);

    return {
      pendingMemberships,
      pendingApprovals,
      acknowledgements: acknowledgementItems,
      recommendedSpaces,
    };
  },

  async getOrgChart(session: RequestSession) {
    const users = await prisma.user.findMany({
      where: {
        tenantId: session.tenant.id,
        isActive: true,
      },
      orderBy: [{ fullName: "asc" }],
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        title: true,
        department: true,
        managerId: true,
      },
    });

    const userMap = new Map(users.map((user) => [user.id, user]));
    const directReports = new Map<string, typeof users>();

    for (const user of users) {
      if (!user.managerId || !userMap.has(user.managerId)) {
        continue;
      }

      const bucket = directReports.get(user.managerId) ?? [];
      bucket.push(user);
      directReports.set(user.managerId, bucket);
    }

    return users
      .filter((user) => !user.managerId || !userMap.has(user.managerId))
      .map((leader) => ({
        ...leader,
        reports: (directReports.get(leader.id) ?? []).map((report) => ({
          ...report,
          reportCount: (directReports.get(report.id) ?? []).length,
        })),
      }));
  },

  async shareEventToSpace(
    session: RequestSession,
    spaceId: string,
    input: ShareEventToSpaceInput,
  ) {
    const space = await getSpaceOrThrow(session, spaceId);
    await ensureCanContribute(session, space.id);

    const event = await prisma.event.findFirst({
      where: {
        id: input.eventId,
        tenantId: session.tenant.id,
      },
    });

    if (!event) {
      throw new Error("Event not found.");
    }

    const eventTag = `event:${event.id}`;
    const startLabel = new Date(event.startAt).toLocaleString("en-IN");
    const existingPosts = await prisma.socialPost.findMany({
      where: {
        tenantId: session.tenant.id,
        spaceId: space.id,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    const existing =
      existingPosts.find((post) =>
        asStringArray(post.tags).includes(eventTag),
      ) ?? null;

    const content = [
      `Upcoming event: ${event.name}`,
      event.description ?? "Join the next workspace event.",
      `Location: ${event.location}`,
      `Starts: ${startLabel}`,
    ].join("\n");

    const payload = {
      tenantId: session.tenant.id,
      spaceId: space.id,
      authorId: session.user.id,
      type: "LINK" as const,
      content,
      visibility: "ALL",
      isPinned: input.pin,
      isAnnouncement: true,
      requiresAck: false,
      tags: ["event", event.status.toLowerCase(), eventTag],
      linkMeta: {
        url: `/workspace/events`,
        title: event.name,
        description: event.description ?? `Event at ${event.location}`,
        image: null,
      },
    };

    const post = existing
      ? await prisma.socialPost.update({
          where: { id: existing.id },
          data: payload,
        })
      : await prisma.socialPost.create({
          data: {
            ...payload,
            reactions: {},
            acknowledgements: [],
          },
        });

    if (!existing) {
      await prisma.communitySpace.update({
        where: { id: space.id },
        data: {
          postCount: { increment: 1 },
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "space.event.share",
        entityType: "social_post",
        entityId: post.id,
        payload: JSON.stringify({
          eventId: event.id,
          spaceId: space.id,
          pinned: input.pin,
        }),
      },
    });

    return post;
  },

  async listSpaces(session: RequestSession) {
    const [spaces, memberships] = await Promise.all([
      prisma.communitySpace.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: [{ mode: "asc" }, { name: "asc" }],
      }),
      prisma.spaceMember.findMany({
        where: {
          tenantId: session.tenant.id,
          userId: session.user.id,
        },
        select: {
          spaceId: true,
          status: true,
          role: true,
        },
      }),
    ]);

    const membershipMap = new Map(
      memberships.map((membership) => [membership.spaceId, membership]),
    );

    return spaces.map((space) => {
      const membership = membershipMap.get(space.id);
      return {
        ...space,
        viewerMembershipStatus: membership?.status ?? null,
        viewerMembershipRole: membership?.role ?? null,
        viewerCanJoin:
          !membership ||
          membership.status === "REJECTED" ||
          membership.status === "LEFT",
        viewerIsMember: membership?.status === "ACTIVE",
        viewerPendingApproval: membership?.status === "PENDING",
      };
    });
  },

  async createSpace(session: RequestSession, input: CreateSpaceInput) {
    const created = await prisma.$transaction(async (tx) => {
      const space = await tx.communitySpace.create({
        data: {
          tenantId: session.tenant.id,
          name: input.name,
          slug: input.slug,
          description: input.description,
          icon: input.icon,
          coverImage: input.coverImage,
          mode: input.mode,
          isPublic: input.isPublic,
          requireApproval: input.requireApproval,
          memberCount: 1,
          postCount: 2,
        },
      });

      await tx.spaceMember.create({
        data: {
          tenantId: session.tenant.id,
          spaceId: space.id,
          userId: session.user.id,
          status: "ACTIVE",
          role: "OWNER",
          joinedAt: new Date(),
          reviewedBy: session.user.id,
          reviewedAt: new Date(),
        },
      });

      await tx.socialPost.createMany({
        data: [
          {
            tenantId: session.tenant.id,
            spaceId: space.id,
            authorId: session.user.id,
            type: "TEXT",
            content: `Welcome to ${space.name}. Introduce yourself, review the purpose of the space, and acknowledge this post once you are ready to participate.`,
            visibility: "ALL",
            isPinned: true,
            isAnnouncement: true,
            requiresAck: true,
            tags: ["onboarding", "welcome"],
            reactions: {},
            acknowledgements: [],
          },
          {
            tenantId: session.tenant.id,
            spaceId: space.id,
            authorId: session.user.id,
            type: "STORY",
            content:
              "Story prompt: share a win, a lesson learned, or a customer moment that this community should remember.",
            visibility: "ALL",
            isPinned: false,
            isAnnouncement: false,
            requiresAck: false,
            tags: ["story", "onboarding"],
            reactions: {},
            acknowledgements: [],
          },
        ],
      });

      return space;
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "space.create",
        entityType: "community_space",
        entityId: created.id,
        payload: JSON.stringify({ slug: created.slug, mode: created.mode }),
      },
    });

    return created;
  },

  async listMembers(session: RequestSession, spaceId: string) {
    const space = await getSpaceOrThrow(session, spaceId);
    const memberships = await prisma.spaceMember.findMany({
      where: {
        tenantId: session.tenant.id,
        spaceId: space.id,
      },
      orderBy: [{ status: "asc" }, { createdAt: "asc" }],
    });

    const userIds = Array.from(
      new Set(
        memberships.flatMap(
          (membership) =>
            [membership.userId, membership.reviewedBy].filter(
              Boolean,
            ) as string[],
        ),
      ),
    );

    const users = userIds.length
      ? await prisma.user.findMany({
          where: {
            tenantId: session.tenant.id,
            id: { in: userIds },
          },
          select: {
            id: true,
            fullName: true,
            email: true,
            role: true,
          },
        })
      : [];

    const userMap = new Map(users.map((user) => [user.id, user]));
    const viewerMembership =
      memberships.find((membership) => membership.userId === session.user.id) ??
      null;
    const canModerate = canModerateSpace(session);
    const mapped = memberships.map((membership) => ({
      id: membership.id,
      status: membership.status,
      role: membership.role,
      createdAt: membership.createdAt,
      joinedAt: membership.joinedAt,
      reviewedAt: membership.reviewedAt,
      user: userMap.get(membership.userId) ?? null,
      reviewedBy: membership.reviewedBy
        ? (userMap.get(membership.reviewedBy) ?? null)
        : null,
      note: membership.note ?? null,
    }));

    return {
      space: {
        id: space.id,
        name: space.name,
        slug: space.slug,
        requireApproval: space.requireApproval,
        memberCount: space.memberCount,
      },
      viewerMembershipStatus: viewerMembership?.status ?? null,
      viewerMembershipRole: viewerMembership?.role ?? null,
      canModerate,
      members: mapped.filter((membership) => membership.status === "ACTIVE"),
      pending: canModerate
        ? mapped.filter((membership) => membership.status === "PENDING")
        : [],
    };
  },

  async joinSpace(
    session: RequestSession,
    spaceId: string,
    input?: RequestMembershipInput,
  ) {
    const space = await getSpaceOrThrow(session, spaceId);
    await ensureNotBanned(session.tenant.id, space.id, session.user.id);

    const existing = await getMembership(space.id, session.user.id);

    if (existing?.status === "ACTIVE") {
      return { status: "ACTIVE", membershipId: existing.id };
    }

    if (existing?.status === "PENDING") {
      return { status: "PENDING", membershipId: existing.id };
    }

    const nextStatus = space.requireApproval ? "PENDING" : "ACTIVE";
    const created = existing
      ? await prisma.spaceMember.update({
          where: { id: existing.id },
          data: {
            status: nextStatus,
            joinedAt: nextStatus === "ACTIVE" ? new Date() : null,
            reviewedAt: nextStatus === "ACTIVE" ? new Date() : null,
            reviewedBy: nextStatus === "ACTIVE" ? session.user.id : null,
            leftAt: null,
            note: input?.note ?? existing.note,
          },
        })
      : await prisma.spaceMember.create({
          data: {
            tenantId: session.tenant.id,
            spaceId: space.id,
            userId: session.user.id,
            status: nextStatus,
            role: "MEMBER",
            joinedAt: nextStatus === "ACTIVE" ? new Date() : null,
            reviewedAt: nextStatus === "ACTIVE" ? new Date() : null,
            reviewedBy: nextStatus === "ACTIVE" ? session.user.id : null,
            note: input?.note,
          },
        });

    if (nextStatus === "ACTIVE") {
      await prisma.communitySpace.update({
        where: { id: space.id },
        data: {
          memberCount: { increment: 1 },
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "space.member.join",
        entityType: "space_member",
        entityId: created.id,
        payload: JSON.stringify({ spaceId: space.id, status: created.status }),
      },
    });

    return { status: created.status, membershipId: created.id };
  },

  async leaveSpace(
    session: RequestSession,
    spaceId: string,
    input?: LeaveMembershipInput,
  ) {
    const space = await getSpaceOrThrow(session, spaceId);
    const existing = await getMembership(space.id, session.user.id);

    if (!existing) {
      return { left: false };
    }

    await prisma.$transaction(async (tx) => {
      await tx.spaceMember.update({
        where: { id: existing.id },
        data: {
          status: "LEFT",
          leftAt: new Date(),
          note: input?.note ?? existing.note,
        },
      });

      if (existing.status === "ACTIVE") {
        await tx.communitySpace.update({
          where: { id: space.id },
          data: {
            memberCount: { decrement: 1 },
          },
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "space.member.leave",
          entityType: "space_member",
          entityId: existing.id,
          payload: JSON.stringify({
            spaceId: space.id,
            previousStatus: existing.status,
          }),
        },
      });
    });

    return { left: true };
  },

  async updateMembershipRole(
    session: RequestSession,
    membershipId: string,
    input: UpdateMembershipRoleInput,
  ) {
    const membership = await prisma.spaceMember.findFirst({
      where: {
        id: membershipId,
        tenantId: session.tenant.id,
      },
    });

    if (!membership) {
      throw new Error("Membership not found.");
    }

    const updated = await prisma.spaceMember.update({
      where: { id: membership.id },
      data: {
        role: input.role,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "space.member.role_update",
        entityType: "space_member",
        entityId: updated.id,
        payload: JSON.stringify({
          role: updated.role,
          spaceId: updated.spaceId,
        }),
      },
    });

    return updated;
  },

  async getFeed(
    session: RequestSession,
    filters: {
      spaceId?: string;
      query?: string;
      announcementsOnly?: boolean;
    },
  ) {
    let viewerMembershipRole: string | null = null;

    if (filters.spaceId) {
      const space = await getSpaceOrThrow(session, filters.spaceId);

      if (
        !canModerateSpace(session) &&
        space.mode === "COMMUNITY" &&
        !space.isPublic
      ) {
        const membership = await getMembership(space.id, session.user.id);

        if (membership?.status !== "ACTIVE") {
          throw new Error("Join this private space before viewing the feed.");
        }

        viewerMembershipRole = membership.role;
      } else {
        const membership = await getMembership(space.id, session.user.id);
        viewerMembershipRole =
          membership?.status === "ACTIVE" ? membership.role : null;
      }
    }

    const posts = await prisma.socialPost.findMany({
      where: {
        tenantId: session.tenant.id,
        spaceId: filters.spaceId,
        ...(filters.announcementsOnly ? { isAnnouncement: true } : {}),
        ...(filters.query
          ? {
              OR: [{ content: { contains: filters.query } }],
            }
          : {}),
      },
      include: {
        space: true,
        comments: {
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: 40,
    });

    const authorIds = Array.from(
      new Set(
        posts.flatMap((post) => [
          post.authorId,
          ...post.comments.map((comment) => comment.authorId),
        ]),
      ),
    );

    const users = authorIds.length
      ? await prisma.user.findMany({
          where: {
            tenantId: session.tenant.id,
            id: { in: authorIds },
          },
          select: {
            id: true,
            fullName: true,
            email: true,
            role: true,
          },
        })
      : [];

    const userMap = new Map(users.map((user) => [user.id, user]));

    return posts
      .filter((post) =>
        canViewPostVisibility({
          visibility: post.visibility,
          membershipRole: viewerMembershipRole,
          isModerator: canModerateSpace(session),
        }),
      )
      .map((post) => ({
        id: post.id,
        type: post.type,
        content: post.content,
        mediaUrls: asStringArray(post.mediaUrls),
        linkMeta: post.linkMeta,
        pollOptions: post.pollOptions,
        visibility: post.visibility,
        isPinned: post.isPinned,
        isAnnouncement: post.isAnnouncement,
        requiresAck: post.requiresAck,
        tags: asStringArray(post.tags),
        reactions: asRecord(post.reactions),
        acknowledgements: asStringArray(post.acknowledgements),
        viewCount: post.viewCount,
        createdAt: post.createdAt,
        updatedAt: post.updatedAt,
        space: {
          id: post.space.id,
          name: post.space.name,
          slug: post.space.slug,
          mode: post.space.mode,
        },
        author: userMap.get(post.authorId) ?? null,
        comments: post.comments.map((comment) => ({
          id: comment.id,
          content: comment.content,
          parentId: comment.parentId,
          createdAt: comment.createdAt,
          reactions: asRecord(comment.reactions),
          author: userMap.get(comment.authorId) ?? null,
        })),
      }));
  },

  async createPost(session: RequestSession, input: CreatePostInput) {
    const space = await ensureCanContribute(session, input.spaceId);

    const created = await prisma.$transaction(async (tx) => {
      const post = await tx.socialPost.create({
        data: {
          tenantId: session.tenant.id,
          spaceId: space.id,
          authorId: session.user.id,
          type: input.type,
          content: input.content,
          mediaUrls: input.mediaUrls,
          linkMeta: input.linkMeta,
          pollOptions: input.pollOptions,
          visibility: input.visibility,
          isPinned: input.isPinned,
          isAnnouncement: input.isAnnouncement,
          requiresAck: input.requiresAck,
          tags: input.tags,
          reactions: {},
          acknowledgements: [],
        },
      });

      await tx.communitySpace.update({
        where: { id: space.id },
        data: { postCount: { increment: 1 } },
      });

      await tx.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "space.post.create",
          entityType: "social_post",
          entityId: post.id,
          payload: JSON.stringify({ type: post.type, spaceId: post.spaceId }),
        },
      });

      return post;
    });

    return created;
  },

  async addComment(
    session: RequestSession,
    postId: string,
    input: CreateCommentInput,
  ) {
    const post = await prisma.socialPost.findFirst({
      where: {
        id: postId,
        tenantId: session.tenant.id,
      },
    });

    if (!post) {
      throw new Error("Post not found.");
    }

    await ensureCanContribute(session, post.spaceId);

    const created = await prisma.socialComment.create({
      data: {
        postId: post.id,
        authorId: session.user.id,
        parentId: input.parentId,
        content: input.content,
        reactions: {},
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "space.comment.create",
        entityType: "social_comment",
        entityId: created.id,
        payload: JSON.stringify({ postId: post.id }),
      },
    });

    return created;
  },

  async reactToPost(
    session: RequestSession,
    postId: string,
    input: ReactToPostInput,
  ) {
    const post = await prisma.socialPost.findFirst({
      where: {
        id: postId,
        tenantId: session.tenant.id,
      },
    });

    if (!post) {
      throw new Error("Post not found.");
    }

    await ensureCanContribute(session, post.spaceId);

    const reactions = asRecord(post.reactions);
    const current = new Set(reactions[input.emoji] ?? []);

    if (current.has(session.user.id)) {
      current.delete(session.user.id);
    } else {
      current.add(session.user.id);
    }

    reactions[input.emoji] = Array.from(current);

    const updated = await prisma.socialPost.update({
      where: { id: post.id },
      data: {
        reactions,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "space.post.react",
        entityType: "social_post",
        entityId: updated.id,
        payload: JSON.stringify({ emoji: input.emoji }),
      },
    });

    return {
      id: updated.id,
      reactions: asRecord(updated.reactions),
    };
  },

  async acknowledgePost(session: RequestSession, postId: string) {
    const post = await prisma.socialPost.findFirst({
      where: {
        id: postId,
        tenantId: session.tenant.id,
      },
    });

    if (!post) {
      throw new Error("Post not found.");
    }

    await ensureCanContribute(session, post.spaceId);

    const acknowledgements = new Set(asStringArray(post.acknowledgements));
    acknowledgements.add(session.user.id);

    const updated = await prisma.socialPost.update({
      where: { id: post.id },
      data: {
        acknowledgements: Array.from(acknowledgements),
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "space.post.acknowledge",
        entityType: "social_post",
        entityId: updated.id,
      },
    });

    return {
      id: updated.id,
      acknowledgements: asStringArray(updated.acknowledgements),
    };
  },

  async listKudos(session: RequestSession) {
    const items = await prisma.kudos.findMany({
      where: {
        tenantId: session.tenant.id,
        isPublic: true,
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    const userIds = Array.from(
      new Set(items.flatMap((item) => [item.fromUserId, item.toUserId])),
    );
    const users = userIds.length
      ? await prisma.user.findMany({
          where: {
            tenantId: session.tenant.id,
            id: { in: userIds },
          },
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        })
      : [];

    const userMap = new Map(users.map((user) => [user.id, user]));

    return items.map((item) => ({
      ...item,
      fromUser: userMap.get(item.fromUserId) ?? null,
      toUser: userMap.get(item.toUserId) ?? null,
    }));
  },

  async createKudos(session: RequestSession, input: CreateKudosInput) {
    const target = await prisma.user.findFirst({
      where: {
        id: input.toUserId,
        tenantId: session.tenant.id,
        isActive: true,
      },
    });

    if (!target) {
      throw new Error("Target user not found.");
    }

    const created = await prisma.kudos.create({
      data: {
        tenantId: session.tenant.id,
        fromUserId: session.user.id,
        toUserId: target.id,
        message: input.message,
        badge: input.badge,
        isPublic: input.isPublic,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "space.kudos.create",
        entityType: "kudos",
        entityId: created.id,
        payload: JSON.stringify({ toUserId: target.id, badge: created.badge }),
      },
    });

    return created;
  },

  async reportPost(
    session: RequestSession,
    postId: string,
    input: ReportPostInput,
  ) {
    const post = await prisma.socialPost.findFirst({
      where: {
        id: postId,
        tenantId: session.tenant.id,
      },
    });

    if (!post) {
      throw new Error("Post not found.");
    }

    const created = await prisma.socialPostReport.create({
      data: {
        tenantId: session.tenant.id,
        postId: post.id,
        reporterId: session.user.id,
        reason: input.reason,
        details: input.details,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "space.post.report",
        entityType: "social_post_report",
        entityId: created.id,
        payload: JSON.stringify({ postId: post.id, reason: created.reason }),
      },
    });

    return created;
  },

  async moderatePost(
    session: RequestSession,
    postId: string,
    input: ModeratePostInput,
  ) {
    const post = await prisma.socialPost.findFirst({
      where: {
        id: postId,
        tenantId: session.tenant.id,
      },
    });

    if (!post) {
      throw new Error("Post not found.");
    }

    if (input.remove) {
      await prisma.$transaction(async (tx) => {
        await tx.socialPost.delete({
          where: { id: post.id },
        });

        await tx.communitySpace.update({
          where: { id: post.spaceId },
          data: {
            postCount: { decrement: 1 },
          },
        });

        await tx.auditLog.create({
          data: {
            tenantId: session.tenant.id,
            actorId: session.user.id,
            action: "space.post.delete",
            entityType: "social_post",
            entityId: post.id,
            payload: JSON.stringify({ spaceId: post.spaceId }),
          },
        });
      });

      return { deleted: true };
    }

    const updated = await prisma.socialPost.update({
      where: { id: post.id },
      data: {
        isPinned: input.isPinned ?? post.isPinned,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "space.post.moderate",
        entityType: "social_post",
        entityId: updated.id,
        payload: JSON.stringify({ isPinned: updated.isPinned }),
      },
    });

    return updated;
  },

  async voteOnPoll(
    session: RequestSession,
    postId: string,
    input: VoteOnPollInput,
  ) {
    const post = await prisma.socialPost.findFirst({
      where: {
        id: postId,
        tenantId: session.tenant.id,
      },
    });

    if (!post) {
      throw new Error("Post not found.");
    }

    await ensureCanContribute(session, post.spaceId);

    const pollOptions = asPollOptions(post.pollOptions);
    if (!pollOptions.length) {
      throw new Error("This post does not have an active poll.");
    }

    if (!pollOptions.some((option) => option.id === input.optionId)) {
      throw new Error("Poll option not found.");
    }

    const reactions = asRecord(post.reactions);
    const nextReactions: Record<string, string[]> = { ...reactions };
    const previousOptionId =
      pollOptions.find((option) =>
        (nextReactions[`poll:${option.id}`] ?? []).includes(session.user.id),
      )?.id ?? null;

    let currentOptionId: string | null = input.optionId;
    const nextPollOptions = pollOptions.map((option) => ({ ...option }));

    if (previousOptionId) {
      const previousKey = `poll:${previousOptionId}`;
      nextReactions[previousKey] = (nextReactions[previousKey] ?? []).filter(
        (userId) => userId !== session.user.id,
      );
      const previousOption = nextPollOptions.find(
        (option) => option.id === previousOptionId,
      );
      if (previousOption) {
        previousOption.votes = Math.max(previousOption.votes - 1, 0);
      }
    }

    if (previousOptionId === input.optionId) {
      currentOptionId = null;
    } else {
      const nextKey = `poll:${input.optionId}`;
      nextReactions[nextKey] = Array.from(
        new Set([...(nextReactions[nextKey] ?? []), session.user.id]),
      );
      const selectedOption = nextPollOptions.find(
        (option) => option.id === input.optionId,
      );
      if (selectedOption) {
        selectedOption.votes += 1;
      }
    }

    const updated = await prisma.socialPost.update({
      where: { id: post.id },
      data: {
        reactions: nextReactions,
        pollOptions: nextPollOptions,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "space.post.poll_vote",
        entityType: "social_post",
        entityId: updated.id,
        payload: JSON.stringify({
          previousOptionId,
          currentOptionId,
        }),
      },
    });

    return {
      postId: updated.id,
      previousOptionId,
      currentOptionId,
      pollOptions: asPollOptions(updated.pollOptions),
    };
  },

  async banMember(
    session: RequestSession,
    spaceId: string,
    input: BanMemberInput,
  ) {
    const space = await prisma.communitySpace.findFirst({
      where: {
        id: spaceId,
        tenantId: session.tenant.id,
      },
    });

    if (!space) {
      throw new Error("Space not found.");
    }

    const target = await prisma.user.findFirst({
      where: {
        id: input.userId,
        tenantId: session.tenant.id,
      },
    });

    if (!target) {
      throw new Error("Target user not found.");
    }

    const existingMembership = await getMembership(space.id, target.id);
    const created = await prisma.$transaction(async (tx) => {
      const ban = await tx.spaceBan.upsert({
        where: {
          spaceId_userId: {
            spaceId: space.id,
            userId: target.id,
          },
        },
        update: {
          reason: input.reason,
          bannedBy: session.user.id,
        },
        create: {
          tenantId: session.tenant.id,
          spaceId: space.id,
          userId: target.id,
          reason: input.reason,
          bannedBy: session.user.id,
        },
      });

      if (existingMembership) {
        await tx.spaceMember.update({
          where: { id: existingMembership.id },
          data: {
            status: "LEFT",
            leftAt: new Date(),
            reviewedAt: new Date(),
            reviewedBy: session.user.id,
            note: input.reason ?? existingMembership.note,
          },
        });

        if (existingMembership.status === "ACTIVE") {
          await tx.communitySpace.update({
            where: { id: space.id },
            data: {
              memberCount: { decrement: 1 },
            },
          });
        }
      }

      return ban;
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "space.member.ban",
        entityType: "space_ban",
        entityId: created.id,
        payload: JSON.stringify({
          spaceId: space.id,
          userId: target.id,
          reason: created.reason,
        }),
      },
    });

    return created;
  },

  async unbanMember(session: RequestSession, banId: string) {
    const existing = await prisma.spaceBan.findFirst({
      where: {
        id: banId,
        tenantId: session.tenant.id,
      },
    });

    if (!existing) {
      throw new Error("Ban not found.");
    }

    await prisma.spaceBan.delete({
      where: { id: existing.id },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "space.member.unban",
        entityType: "space_ban",
        entityId: existing.id,
        payload: JSON.stringify({
          spaceId: existing.spaceId,
          userId: existing.userId,
        }),
      },
    });

    return { removed: true };
  },

  async reviewMembership(
    session: RequestSession,
    membershipId: string,
    input: ReviewMembershipInput,
  ) {
    const membership = await prisma.spaceMember.findFirst({
      where: {
        id: membershipId,
        tenantId: session.tenant.id,
      },
    });

    if (!membership) {
      throw new Error("Membership not found.");
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.spaceMember.update({
        where: { id: membership.id },
        data: {
          status: input.status,
          reviewedBy: input.status === "ACTIVE" ? session.user.id : null,
          reviewedAt: new Date(),
          joinedAt:
            input.status === "ACTIVE"
              ? (membership.joinedAt ?? new Date())
              : membership.joinedAt,
          leftAt: input.status === "REJECTED" ? new Date() : null,
          note: input.note ?? membership.note,
        },
      });

      if (membership.status !== "ACTIVE" && input.status === "ACTIVE") {
        await tx.communitySpace.update({
          where: { id: membership.spaceId },
          data: {
            memberCount: { increment: 1 },
          },
        });
      }

      if (membership.status === "ACTIVE" && input.status === "REJECTED") {
        await tx.communitySpace.update({
          where: { id: membership.spaceId },
          data: {
            memberCount: { decrement: 1 },
          },
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "space.member.review",
          entityType: "space_member",
          entityId: membership.id,
          payload: JSON.stringify({
            status: input.status,
            spaceId: membership.spaceId,
            userId: membership.userId,
          }),
        },
      });

      return next;
    });

    return updated;
  },

  async getModerationDashboard(session: RequestSession, spaceId?: string) {
    const [reports, bans] = await Promise.all([
      prisma.socialPostReport.findMany({
        where: {
          tenantId: session.tenant.id,
          ...(spaceId
            ? {
                post: {
                  spaceId,
                },
              }
            : {}),
        },
        include: {
          post: {
            include: {
              space: true,
            },
          },
        },
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        take: 50,
      }),
      prisma.spaceBan.findMany({
        where: {
          tenantId: session.tenant.id,
          ...(spaceId ? { spaceId } : {}),
        },
        include: {
          space: true,
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    ]);

    const userIds = Array.from(
      new Set([
        ...reports.map((item: any) => item.reporterId),
        ...reports.map((item: any) => item.post.authorId),
        ...bans.map((item: any) => item.userId),
        ...bans.map((item: any) => item.bannedBy),
      ]),
    );

    const users = userIds.length
      ? await prisma.user.findMany({
          where: {
            tenantId: session.tenant.id,
            id: { in: userIds },
          },
          select: {
            id: true,
            fullName: true,
            email: true,
            role: true,
          },
        })
      : [];

    const userMap = new Map(users.map((user) => [user.id, user]));

    return {
      reports: reports.map((item: any) => ({
        id: item.id,
        reason: item.reason,
        details: item.details,
        status: item.status,
        resolution: item.resolution,
        createdAt: item.createdAt,
        reporter: userMap.get(item.reporterId) ?? null,
        post: {
          id: item.post.id,
          content: item.post.content,
          isPinned: item.post.isPinned,
          createdAt: item.post.createdAt,
          author: userMap.get(item.post.authorId) ?? null,
          space: {
            id: item.post.space.id,
            name: item.post.space.name,
            slug: item.post.space.slug,
          },
        },
      })),
      bans: bans.map((item: any) => ({
        id: item.id,
        reason: item.reason,
        createdAt: item.createdAt,
        user: userMap.get(item.userId) ?? null,
        bannedBy: userMap.get(item.bannedBy) ?? null,
        space: {
          id: item.space.id,
          name: item.space.name,
          slug: item.space.slug,
        },
      })),
    };
  },

  async reviewReport(
    session: RequestSession,
    reportId: string,
    input: ReviewReportInput,
  ) {
    const existing = await prisma.socialPostReport.findFirst({
      where: {
        id: reportId,
        tenantId: session.tenant.id,
      },
    });

    if (!existing) {
      throw new Error("Report not found.");
    }

    if (input.removePost) {
      await this.moderatePost(session, existing.postId, { remove: true });
    }

    const updated = await prisma.socialPostReport.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        resolution: input.resolution,
        reviewedBy: session.user.id,
        reviewedAt: new Date(),
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "space.report.review",
        entityType: "social_post_report",
        entityId: updated.id,
        payload: JSON.stringify({
          status: updated.status,
          removePost: input.removePost,
        }),
      },
    });

    return updated;
  },

  async getSpaceAnalytics(
    session: RequestSession,
    query?: { spaceId?: string; days?: number },
  ) {
    const days = query?.days ?? 30;
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const spaces = query?.spaceId
      ? await prisma.communitySpace.findMany({
          where: { tenantId: session.tenant.id, id: query.spaceId },
        })
      : await prisma.communitySpace.findMany({
          where: { tenantId: session.tenant.id },
        });

    const memberships = await prisma.spaceMember.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(query?.spaceId ? { spaceId: query.spaceId } : {}),
      },
    });

    const posts = await prisma.socialPost.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(query?.spaceId ? { spaceId: query.spaceId } : {}),
        createdAt: { gte: since },
      },
      orderBy: { createdAt: "desc" },
    });

    const comments = await prisma.socialComment.findMany({
      where: {
        post: { tenantId: session.tenant.id },
        createdAt: { gte: since },
      },
      include: { post: { select: { spaceId: true } } },
    });

    const relevantComments = query?.spaceId
      ? comments.filter((c) => c.post?.spaceId === query.spaceId)
      : comments;

    const activeMembers = memberships.filter(
      (m) => m.status === "ACTIVE",
    ).length;
    const pendingMembers = memberships.filter(
      (m) => m.status === "PENDING",
    ).length;
    const supporterMembers = memberships.filter(
      (m) => m.status === "ACTIVE" && m.role === "SUPPORTER",
    ).length;
    const newMembers = memberships.filter((m) => m.createdAt >= since).length;

    const postCount = posts.length;
    const storyPosts = posts.filter((p) => p.type === "STORY").length;
    const announcementPosts = posts.filter((p) => p.isAnnouncement).length;
    const pollPosts = posts.filter((p) => p.type === "POLL").length;
    const pinnedPosts = posts.filter((p) => p.isPinned).length;

    const totalReactions = posts.reduce((sum, post) => {
      const reactions = asRecord(post.reactions);
      return (
        sum +
        Object.values(reactions).reduce(
          (s, arr) => s + (Array.isArray(arr) ? arr.length : 0),
          0,
        )
      );
    }, 0);

    const totalAcknowledgements = posts.reduce(
      (sum, post) => sum + asStringArray(post.acknowledgements).length,
      0,
    );

    const totalPollVotes = posts.reduce((sum, post) => {
      const options = asPollOptions(post.pollOptions);
      return sum + options.reduce((s, opt) => s + (opt.votes ?? 0), 0);
    }, 0);

    const authorPostCounts = new Map<string, number>();
    for (const post of posts) {
      authorPostCounts.set(
        post.authorId,
        (authorPostCounts.get(post.authorId) ?? 0) + 1,
      );
    }

    const topAuthors = Array.from(authorPostCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([authorId, count]) => ({ authorId, postCount: count }));

    const spaceMetrics = spaces.map((space) => {
      const spaceMemberships = memberships.filter(
        (m) => m.spaceId === space.id,
      );
      const spacePosts = posts.filter((p) => p.spaceId === space.id);
      const spaceComments = relevantComments.filter(
        (c) => c.post?.spaceId === space.id,
      );
      return {
        spaceId: space.id,
        name: space.name,
        mode: space.mode,
        activeMembers: spaceMemberships.filter((m) => m.status === "ACTIVE")
          .length,
        pendingMembers: spaceMemberships.filter((m) => m.status === "PENDING")
          .length,
        supporters: spaceMemberships.filter(
          (m) => m.status === "ACTIVE" && m.role === "SUPPORTER",
        ).length,
        posts: spacePosts.length,
        comments: spaceComments.length,
        reactions: spacePosts.reduce((sum, post) => {
          const reactions = asRecord(post.reactions);
          return (
            sum +
            Object.values(reactions).reduce(
              (s, arr) => s + (Array.isArray(arr) ? arr.length : 0),
              0,
            )
          );
        }, 0),
      };
    });

    return {
      periodDays: days,
      since: since.toISOString(),
      totals: {
        spaces: spaces.length,
        activeMembers,
        pendingMembers,
        supporterMembers,
        newMembers,
        posts: postCount,
        stories: storyPosts,
        announcements: announcementPosts,
        polls: pollPosts,
        pinned: pinnedPosts,
        comments: relevantComments.length,
        reactions: totalReactions,
        acknowledgements: totalAcknowledgements,
        pollVotes: totalPollVotes,
      },
      topAuthors,
      spaceMetrics,
    };
  },

  async getSpaceMonetization(
    session: RequestSession,
    query?: { spaceId?: string },
  ) {
    const spaces = query?.spaceId
      ? await prisma.communitySpace.findMany({
          where: { tenantId: session.tenant.id, id: query.spaceId },
        })
      : await prisma.communitySpace.findMany({
          where: { tenantId: session.tenant.id },
        });

    const memberships = await prisma.spaceMember.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(query?.spaceId ? { spaceId: query.spaceId } : {}),
        status: "ACTIVE",
      },
    });

    const plans = await prisma.billingPlan.findMany({
      where: { tenantId: session.tenant.id, status: "ACTIVE" },
    });

    const subscriptions = await prisma.billingSubscription.findMany({
      where: {
        tenantId: session.tenant.id,
        status: { in: ["ACTIVE", "TRIAL"] },
      },
    });

    const totalSupporters = memberships.filter(
      (m) => m.role === "SUPPORTER",
    ).length;
    const totalMembers = memberships.length;
    const supporterRate =
      totalMembers > 0
        ? Number(((totalSupporters / totalMembers) * 100).toFixed(1))
        : 0;

    const planMrr = plans.reduce((sum, plan) => sum + (plan.mrr ?? 0), 0);
    const planSubscribers = plans.reduce(
      (sum, plan) => sum + (plan.subscribers ?? 0),
      0,
    );

    const spaceMonetization = spaces.map((space) => {
      const spaceMemberships = memberships.filter(
        (m) => m.spaceId === space.id,
      );
      const spaceSupporters = spaceMemberships.filter(
        (m) => m.role === "SUPPORTER",
      ).length;
      const conversion =
        spaceMemberships.length > 0
          ? Number(
              ((spaceSupporters / spaceMemberships.length) * 100).toFixed(1),
            )
          : 0;

      return {
        spaceId: space.id,
        name: space.name,
        slug: space.slug,
        mode: space.mode,
        isPublic: space.isPublic,
        requireApproval: space.requireApproval,
        activeMembers: spaceMemberships.length,
        supporters: spaceSupporters,
        conversionRate: conversion,
        monetizationReady: space.mode === "COMMUNITY" && space.isPublic,
      };
    });

    return {
      totals: {
        spaces: spaces.length,
        communitySpaces: spaces.filter((s) => s.mode === "COMMUNITY").length,
        publicSpaces: spaces.filter((s) => s.isPublic).length,
        activeMembers: totalMembers,
        supporters: totalSupporters,
        supporterRate,
        billingPlans: plans.length,
        planSubscribers,
        planMrr: Number(planMrr.toFixed(2)),
        activeSubscriptions: subscriptions.length,
      },
      plans: plans.map((plan) => ({
        id: plan.id,
        name: plan.name,
        interval: plan.interval,
        price: plan.price,
        subscribers: plan.subscribers,
        mrr: plan.mrr,
      })),
      spaces: spaceMonetization,
    };
  },
};
