import { randomUUID } from "node:crypto";
import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateDocumentCommentInput,
  CreateDocumentInput,
  ListDocumentsQueryInput,
  RestoreDocumentVersionInput,
  UpdateDocumentCollaborationInput,
  UpdateDocumentCollaboratorStatusInput,
  UpdateDocumentInput,
  UpdateDocumentShareInput
} from "./documents.schema";

const db = prisma as any;

type DocumentCommentRecord = {
  id: string;
  body: string;
  parentCommentId: string | null;
  authorId: string;
  authorName: string;
  authorEmail: string;
  createdAt: string;
};

type DocumentContentRecord = {
  type?: string;
  text?: string;
  comments?: DocumentCommentRecord[];
  collaborators?: DocumentCollaboratorRecord[];
  workflow?: DocumentWorkflowRecord;
  publishing?: DocumentPublishingRecord;
  [key: string]: unknown;
};

type DocumentCollaboratorRecord = {
  id: string;
  name: string;
  email: string;
  role: "viewer" | "editor" | "reviewer" | "publisher";
  required: boolean;
  status: "invited" | "approved" | "changes_requested";
  updatedAt: string;
};

type DocumentWorkflowRecord = {
  accessMode: "private" | "team" | "restricted" | "public_readonly";
  reviewMode: "open" | "approval_required";
  requireApprovalsBeforeShare: boolean;
};

type DocumentPublishingRecord = {
  heroTitle: string | null;
  heroSubtitle: string | null;
  accentColor: string;
  ctaLabel: string;
};

type DocumentAutomationSuggestion = {
  type:
    | "REQUEST_APPROVALS"
    | "RESOLVE_FEEDBACK"
    | "REFRESH_CONTENT"
    | "POLISH_PUBLISHING"
    | "ENABLE_SHARING";
  title: string;
  detail: string;
  action: string;
  priority: "critical" | "high" | "medium";
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function makeExcerpt(contentText: string) {
  const normalized = contentText.replace(/\s+/g, " ").trim();
  return normalized.slice(0, 180);
}

function buildShareUrl(publicShareToken?: string | null) {
  return publicShareToken ? `/api/v1/documents/share/${publicShareToken}` : null;
}

function stripHtml(value: string) {
  return value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function normalizeCommentRecord(value: unknown): DocumentCommentRecord | null {
  if (!isRecord(value) || typeof value.body !== "string") {
    return null;
  }

  return {
    id: typeof value.id === "string" ? value.id : randomUUID(),
    body: value.body,
    parentCommentId:
      typeof value.parentCommentId === "string"
        ? value.parentCommentId
        : typeof value.parentId === "string"
          ? value.parentId
          : null,
    authorId: typeof value.authorId === "string" ? value.authorId : "system",
    authorName: typeof value.authorName === "string" ? value.authorName : "System",
    authorEmail: typeof value.authorEmail === "string" ? value.authorEmail : "system@stepup.local",
    createdAt: typeof value.createdAt === "string" ? value.createdAt : new Date().toISOString()
  };
}

function normalizeCollaboratorRecord(value: unknown): DocumentCollaboratorRecord | null {
  if (!isRecord(value) || typeof value.email !== "string") {
    return null;
  }

  const role =
    value.role === "viewer" || value.role === "editor" || value.role === "reviewer" || value.role === "publisher"
      ? value.role
      : "viewer";
  const status =
    value.status === "approved" || value.status === "changes_requested" || value.status === "invited"
      ? value.status
      : "invited";

  return {
    id: typeof value.id === "string" ? value.id : randomUUID(),
    name: typeof value.name === "string" && value.name.trim() ? value.name.trim() : value.email,
    email: value.email.trim().toLowerCase(),
    role,
    required: typeof value.required === "boolean" ? value.required : role === "reviewer" || role === "publisher",
    status,
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : new Date().toISOString()
  };
}

function extractDocumentCollaborators(content: unknown) {
  if (!isRecord(content) || !Array.isArray(content.collaborators)) {
    return [];
  }

  return content.collaborators
    .map(normalizeCollaboratorRecord)
    .filter((item): item is DocumentCollaboratorRecord => Boolean(item));
}

function normalizeDocumentWorkflow(value: unknown): DocumentWorkflowRecord {
  if (!isRecord(value)) {
    return {
      accessMode: "team",
      reviewMode: "open",
      requireApprovalsBeforeShare: false
    };
  }

  return {
    accessMode:
      value.accessMode === "private" ||
      value.accessMode === "team" ||
      value.accessMode === "restricted" ||
      value.accessMode === "public_readonly"
        ? value.accessMode
        : "team",
    reviewMode: value.reviewMode === "approval_required" ? "approval_required" : "open",
    requireApprovalsBeforeShare: Boolean(value.requireApprovalsBeforeShare)
  };
}

function normalizeDocumentPublishing(value: unknown, fallbackTitle: string): DocumentPublishingRecord {
  if (!isRecord(value)) {
    return {
      heroTitle: fallbackTitle,
      heroSubtitle: null,
      accentColor: "#9a3412",
      ctaLabel: "Open StepUp"
    };
  }

  return {
    heroTitle: typeof value.heroTitle === "string" && value.heroTitle.trim() ? value.heroTitle.trim() : fallbackTitle,
    heroSubtitle:
      typeof value.heroSubtitle === "string" && value.heroSubtitle.trim() ? value.heroSubtitle.trim() : null,
    accentColor:
      typeof value.accentColor === "string" && /^#[0-9a-f]{6}$/i.test(value.accentColor)
        ? value.accentColor
        : "#9a3412",
    ctaLabel: typeof value.ctaLabel === "string" && value.ctaLabel.trim() ? value.ctaLabel.trim() : "Open StepUp"
  };
}

function extractDocumentWorkflow(content: unknown) {
  if (!isRecord(content)) {
    return normalizeDocumentWorkflow(null);
  }

  return normalizeDocumentWorkflow(content.workflow);
}

function extractDocumentPublishing(content: unknown, fallbackTitle: string) {
  if (!isRecord(content)) {
    return normalizeDocumentPublishing(null, fallbackTitle);
  }

  return normalizeDocumentPublishing(content.publishing, fallbackTitle);
}

function extractDocumentComments(content: unknown): DocumentCommentRecord[] {
  if (!isRecord(content) || !Array.isArray(content.comments)) {
    return [];
  }

  return content.comments.map(normalizeCommentRecord).filter((item): item is DocumentCommentRecord => Boolean(item));
}

function getDocumentText(content: unknown, fallbackText = "") {
  if (!isRecord(content)) {
    return fallbackText;
  }

  if (typeof content.text === "string") {
    return content.text;
  }

  return fallbackText;
}

function normalizeDocumentContent(
  content: unknown,
  fallbackText: string,
  comments: DocumentCommentRecord[],
  fallbackTitle = "Untitled document"
): DocumentContentRecord {
  const collaborators = extractDocumentCollaborators(content);
  const workflow = extractDocumentWorkflow(content);
  const publishing = extractDocumentPublishing(content, fallbackTitle);

  if (isRecord(content)) {
    return {
      ...content,
      type: typeof content.type === "string" ? content.type : "doc",
      text: getDocumentText(content, fallbackText),
      comments,
      collaborators,
      workflow,
      publishing
    };
  }

  return {
    type: "doc",
    text: fallbackText,
    comments,
    collaborators,
    workflow,
    publishing
  };
}

function getSearchText(document: any, scope: ListDocumentsQueryInput["scope"], comments: DocumentCommentRecord[]) {
  const chunks: string[] = [];

  if (scope === "all" || scope === "title") {
    chunks.push(document.title);
  }

  if (scope === "all" || scope === "content") {
    chunks.push(document.contentText ?? "");
  }

  if (scope === "all" || scope === "comments") {
    chunks.push(comments.map((comment) => `${comment.body} ${comment.authorName} ${comment.authorEmail}`).join(" "));
  }

  return chunks.join(" ").toLowerCase();
}

function mapDocument(document: any, versions: any[] = []) {
  const comments = extractDocumentComments(document.content);
  const collaborators = extractDocumentCollaborators(document.content);
  const workflow = extractDocumentWorkflow(document.content);
  const publishing = extractDocumentPublishing(document.content, document.title);
  const requiredReviewers = collaborators.filter((collaborator) => collaborator.required);
  const approvedReviewers = requiredReviewers.filter((collaborator) => collaborator.status === "approved");

  return {
    ...document,
    content: normalizeDocumentContent(document.content, document.contentText ?? "", comments, document.title),
    excerpt: makeExcerpt(document.contentText ?? ""),
    comments,
    collaborators,
    workflow,
    publishing,
    commentCount: comments.length,
    lastCommentAt: comments.length ? comments[comments.length - 1].createdAt : null,
    isShared: Boolean(document.publicShareToken),
    shareUrl: buildShareUrl(document.publicShareToken),
    versionCount: versions.length ? versions[0].versionNumber : 0,
    collaborationSummary: {
      accessMode: workflow.accessMode,
      reviewMode: workflow.reviewMode,
      requiredReviewerCount: requiredReviewers.length,
      approvedReviewerCount: approvedReviewers.length
    }
  };
}

async function ensureParent(session: RequestSession, parentId?: string | null) {
  if (!parentId) {
    return null;
  }

  const parent = await db.document.findFirst({
    where: {
      id: parentId,
      tenantId: session.tenant.id
    }
  });

  if (!parent) {
    throw new Error("Parent document not found.");
  }

  return parent;
}

async function getDocumentOrThrow(session: RequestSession, documentId: string) {
  const document = await db.document.findFirst({
    where: {
      id: documentId,
      tenantId: session.tenant.id
    },
    include: {
      versions: {
        orderBy: { versionNumber: "desc" },
        take: 5
      },
      children: {
        select: {
          id: true,
          title: true,
          updatedAt: true
        },
        orderBy: { updatedAt: "desc" }
      }
    }
  });

  if (!document) {
    throw new Error("Document not found.");
  }

  return document;
}

function buildSortedDocuments(items: any[], query: ListDocumentsQueryInput) {
  const sorted = [...items];

  if (query.sort === "alpha") {
    sorted.sort((left, right) => left.title.localeCompare(right.title));
  } else if (query.sort === "shared") {
    sorted.sort((left, right) => {
      const leftScore = left.publicShareToken ? 1 : 0;
      const rightScore = right.publicShareToken ? 1 : 0;
      return rightScore - leftScore || new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime();
    });
  } else {
    sorted.sort((left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime());
  }

  return sorted;
}

function pruneCommentThread(comments: DocumentCommentRecord[], commentId: string) {
  const removalIds = new Set<string>([commentId]);

  let changed = true;
  while (changed) {
    changed = false;
    for (const comment of comments) {
      if (comment.parentCommentId && removalIds.has(comment.parentCommentId) && !removalIds.has(comment.id)) {
        removalIds.add(comment.id);
        changed = true;
      }
    }
  }

  return comments.filter((comment) => !removalIds.has(comment.id));
}

type DocumentReadiness = {
  isReady: boolean;
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  document: {
    id: string;
    title: string;
    wordCount: number;
    childCount: number;
    commentCount: number;
    unresolvedCommentCount: number;
    versionCount: number;
    daysSinceUpdate: number;
    isShared: boolean;
    lastVersionAt: string | null;
    lastCommentAt: string | null;
  };
};

type DocumentsOpsItem = {
  id: string;
  title: string;
  priority: "critical" | "high" | "medium";
  reasons: string[];
  recommendedAction: string;
  updatedAt: string;
  isShared: boolean;
  blockerCount: number;
  warningCount: number;
};

export function buildDocumentAutomation(document: any, now = new Date()) {
  const readiness = buildDocumentReadiness({
    ...document,
    updatedAt: document.updatedAt ?? now.toISOString()
  });
  const workflow = extractDocumentWorkflow(document.content);
  const publishing = extractDocumentPublishing(document.content, document.title ?? "Untitled document");
  const isShared = Boolean(document.publicShareToken);
  const suggestions: DocumentAutomationSuggestion[] = [];

  if (readiness.document.unresolvedCommentCount > 0) {
    suggestions.push({
      type: "RESOLVE_FEEDBACK",
      title: "Resolve review feedback",
      detail: `${readiness.document.unresolvedCommentCount} comments were added after the latest version snapshot.`,
      action: "review_comments",
      priority: isShared ? "critical" : "high"
    });
  }

  if (workflow.requireApprovalsBeforeShare) {
    const collaborators = extractDocumentCollaborators(document.content);
    const pendingReviewers = collaborators.filter(
      (collaborator) => collaborator.required && collaborator.status !== "approved"
    );
    if (pendingReviewers.length > 0) {
      suggestions.push({
        type: "REQUEST_APPROVALS",
        title: "Collect required approvals",
        detail: `${pendingReviewers.length} required reviewers are still pending approval.`,
        action: "request_approvals",
        priority: isShared ? "critical" : "high"
      });
    }
  }

  if (readiness.document.daysSinceUpdate >= 30) {
    suggestions.push({
      type: "REFRESH_CONTENT",
      title: "Refresh stale content",
      detail: `This document has been untouched for ${readiness.document.daysSinceUpdate} days.`,
      action: "refresh_document",
      priority: readiness.document.daysSinceUpdate >= 45 ? "high" : "medium"
    });
  }

  if (isShared && !publishing.heroSubtitle) {
    suggestions.push({
      type: "POLISH_PUBLISHING",
      title: "Improve public presentation",
      detail: "Shared documents should have a public subtitle for better context.",
      action: "update_publishing",
      priority: "medium"
    });
  }

  if (!isShared && readiness.isReady && readiness.document.wordCount >= 80) {
    suggestions.push({
      type: "ENABLE_SHARING",
      title: "Publish the document",
      detail: "The document is ready to share publicly.",
      action: "rotate_share_token",
      priority: "medium"
    });
  }

  return {
    generatedAt: now.toISOString(),
    totalSuggestions: suggestions.length,
    suggestions
  };
}

function getDocumentWordCount(contentText: string) {
  const normalized = stripHtml(contentText).trim();
  return normalized ? normalized.split(/\s+/).length : 0;
}

function getDaysSince(date: string) {
  return Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 86_400_000));
}

export function buildDocumentReadiness(document: any): DocumentReadiness {
  const versions = Array.isArray(document.versions) ? document.versions : [];
  const comments = extractDocumentComments(document.content);
  const collaborators = extractDocumentCollaborators(document.content);
  const workflow = extractDocumentWorkflow(document.content);
  const publishing = extractDocumentPublishing(document.content, document.title);
  const latestVersionAt = versions[0]?.createdAt ? new Date(versions[0].createdAt).toISOString() : null;
  const lastCommentAt = comments.length ? comments[comments.length - 1]!.createdAt : null;
  const unresolvedComments = comments.filter((comment) => {
    if (!latestVersionAt) {
      return true;
    }

    return new Date(comment.createdAt).getTime() > new Date(latestVersionAt).getTime();
  });
  const wordCount = getDocumentWordCount(document.contentText ?? "");
  const daysSinceUpdate = getDaysSince(document.updatedAt);
  const pendingRequiredReviewers = collaborators.filter(
    (collaborator) => collaborator.required && collaborator.status !== "approved"
  );
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (wordCount === 0) {
    blockers.push("Document body is empty.");
  } else if (Boolean(document.publicShareToken) && wordCount < 80) {
    blockers.push("Shared documents need at least 80 words of content.");
  }

  if (Boolean(document.publicShareToken) && !stripHtml(document.contentText ?? "").includes(".")) {
    warnings.push("Shared document should read like a polished public draft.");
  }

  if (unresolvedComments.length > 0) {
    if (Boolean(document.publicShareToken)) {
      blockers.push("Shared document has unresolved review comments.");
    } else {
      warnings.push("Document has unresolved review comments.");
    }
  }

  if (
    Boolean(document.publicShareToken) &&
    workflow.requireApprovalsBeforeShare &&
    pendingRequiredReviewers.length > 0
  ) {
    blockers.push("Shared document is waiting on required reviewer approvals.");
  }

  if ((document.versions?.length ?? 0) >= 10) {
    warnings.push("Document has high version churn and may need consolidation.");
  }

  if (daysSinceUpdate >= 45) {
    warnings.push("Document has gone stale.");
  }

  if (!document.parentId && (document.children?.length ?? 0) >= 6 && daysSinceUpdate >= 21) {
    warnings.push("Large parent document should be reviewed for navigation and freshness.");
  }

  if (Boolean(document.publicShareToken) && !publishing.heroSubtitle) {
    warnings.push("Shared document should have a public subtitle.");
  }

  if (workflow.accessMode === "restricted" && collaborators.length === 0) {
    warnings.push("Restricted documents should name at least one collaborator.");
  }

  const recommendedAction = blockers.length
    ? blockers.some((item) => item.toLowerCase().includes("review comments"))
      ? "resolve_comments"
      : "complete_content"
    : warnings.some((item) => item.toLowerCase().includes("stale"))
      ? "refresh_document"
      : warnings.some((item) => item.toLowerCase().includes("version churn"))
        ? "consolidate_versions"
        : warnings.some((item) => item.toLowerCase().includes("review comments"))
          ? "review_comments"
          : "monitor";

  return {
    isReady: blockers.length === 0,
    blockers,
    warnings,
    recommendedAction,
    document: {
      id: document.id,
      title: document.title,
      wordCount,
      childCount: document.children?.length ?? 0,
      commentCount: comments.length,
      unresolvedCommentCount: unresolvedComments.length,
      versionCount: document.versions?.[0]?.versionNumber ?? versions.length,
      daysSinceUpdate,
      isShared: Boolean(document.publicShareToken),
      lastVersionAt: latestVersionAt,
      lastCommentAt
    }
  };
}

export const documentsService = {
  async getSummary(session: RequestSession) {
    const documents = await db.document.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 1
        }
      }
    });

    let totalComments = 0;

    for (const document of documents) {
      totalComments += extractDocumentComments(document.content).length;
    }

    return {
      totalDocuments: documents.length,
      sharedDocuments: documents.filter((document: any) => Boolean(document.publicShareToken)).length,
      totalComments,
      totalVersions: documents.reduce((sum: number, document: any) => sum + (document.versions[0]?.versionNumber ?? 0), 0)
    };
  },

  async getOpsQueue(session: RequestSession) {
    const documents = await db.document.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 1
        },
        children: {
          select: { id: true }
        }
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    const items: DocumentsOpsItem[] = documents
      .map((document: any) => {
        const readiness = buildDocumentReadiness(document);
        const reasons = [...readiness.blockers, ...readiness.warnings];

        if (!reasons.length) {
          return null;
        }

        const priority: DocumentsOpsItem["priority"] = readiness.blockers.length
          ? "critical"
          : readiness.warnings.some((item: string) => item.toLowerCase().includes("stale"))
            ? "high"
            : "medium";

        return {
          id: document.id,
          title: document.title,
          priority,
          reasons,
          recommendedAction: readiness.recommendedAction,
          updatedAt: document.updatedAt,
          isShared: Boolean(document.publicShareToken),
          blockerCount: readiness.blockers.length,
          warningCount: readiness.warnings.length
        } satisfies DocumentsOpsItem;
      })
      .filter((item: DocumentsOpsItem | null): item is DocumentsOpsItem => Boolean(item));

    return {
      items,
      counts: {
        critical: items.filter((item: DocumentsOpsItem) => item.priority === "critical").length,
        high: items.filter((item: DocumentsOpsItem) => item.priority === "high").length,
        medium: items.filter((item: DocumentsOpsItem) => item.priority === "medium").length
      }
    };
  },

  async listDocuments(session: RequestSession, filters: ListDocumentsQueryInput) {
    const items = await db.document.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(filters.parentId ? { parentId: filters.parentId } : {}),
        ...(filters.sharedOnly ? { publicShareToken: { not: null } } : {})
      },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 1
        },
        children: {
          select: { id: true }
        }
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    const filtered = items.filter((item: any) => {
      if (!filters.q) {
        return true;
      }

      const comments = extractDocumentComments(item.content);
      return getSearchText(item, filters.scope, comments).includes(filters.q.toLowerCase());
    });

    return buildSortedDocuments(filtered, filters).map((item: any) => {
      const mapped = mapDocument(item, item.versions);

      return {
        id: mapped.id,
        title: mapped.title,
        parentId: mapped.parentId,
        content: mapped.content,
        contentText: mapped.contentText,
        excerpt: mapped.excerpt,
        publicShareToken: mapped.publicShareToken,
        shareUrl: mapped.shareUrl,
        createdBy: mapped.createdBy,
        updatedBy: mapped.updatedBy,
        createdAt: mapped.createdAt,
        updatedAt: mapped.updatedAt,
        childCount: item.children.length,
        versionCount: mapped.versionCount,
        commentCount: mapped.commentCount,
        lastCommentAt: mapped.lastCommentAt,
        isShared: mapped.isShared,
        collaborators: mapped.collaborators,
        workflow: mapped.workflow,
        publishing: mapped.publishing,
        collaborationSummary: mapped.collaborationSummary
      };
    });
  },

  async getDocumentDetail(session: RequestSession, documentId: string) {
    const document = await getDocumentOrThrow(session, documentId);
    const mapped = mapDocument(document, document.versions);

    return {
      ...mapped,
      childCount: document.children.length,
      versions: document.versions.map((version: any) => ({
        id: version.id,
        versionNumber: version.versionNumber,
        title: version.title,
        contentText: version.contentText,
        createdAt: version.createdAt,
        createdBy: version.createdBy
      })),
      children: document.children
    };
  },

  async getDocumentReadiness(session: RequestSession, documentId: string) {
    const document = await getDocumentOrThrow(session, documentId);
    return buildDocumentReadiness(document);
  },

  async getDocumentAutomation(session: RequestSession, documentId: string) {
    const document = await getDocumentOrThrow(session, documentId);
    return buildDocumentAutomation(document);
  },

  async getDocumentActivity(session: RequestSession, documentId: string) {
    const document = await getDocumentOrThrow(session, documentId);

    return prisma.auditLog.findMany({
      where: {
        tenantId: session.tenant.id,
        entityType: "document",
        entityId: document.id
      },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        action: true,
        payload: true,
        createdAt: true,
        actor: {
          select: {
            id: true,
            fullName: true,
            email: true
          }
        }
      }
    });
  },

  async exportDocument(session: RequestSession, documentId: string, format: "html" | "txt" | "md" | "json") {
    const document = await getDocumentOrThrow(session, documentId);
    const mapped = mapDocument(document, document.versions);
    const mappedComments = mapped.comments as DocumentCommentRecord[];
    const safeName = mapped.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "document";

    if (format === "json") {
      return {
        fileName: `${safeName}.json`,
        contentType: "application/json",
        body: JSON.stringify(mapped, null, 2)
      };
    }

    if (format === "txt") {
      const text = [
        mapped.title,
        "",
        stripHtml(mapped.contentText || ""),
        "",
        mapped.comments.length ? "Comments:" : "",
        ...mappedComments.map((comment) => `- ${comment.authorName}: ${comment.body}`)
      ].join("\n");
      return {
        fileName: `${safeName}.txt`,
        contentType: "text/plain; charset=utf-8",
        body: text
      };
    }

    if (format === "md") {
      const markdown = [
        `# ${mapped.title}`,
        "",
        stripHtml(mapped.contentText || ""),
        "",
        mapped.comments.length ? "## Comments" : "",
        ...mappedComments.map((comment) => `- **${comment.authorName}**: ${comment.body}`)
      ].join("\n");
      return {
        fileName: `${safeName}.md`,
        contentType: "text/markdown; charset=utf-8",
        body: markdown
      };
    }

    const html = `<!doctype html><html><head><meta charset="utf-8"/><title>${mapped.title}</title><style>
      body{font-family:Arial,sans-serif;max-width:900px;margin:0 auto;padding:32px;background:#f7f2ec;color:#241812}
      article{background:#fff;border:1px solid #e1d2c2;border-radius:18px;padding:28px}
      .meta{color:#7e6c5e;font-size:14px}
    </style></head><body><article><h1>${mapped.title}</h1><div class="meta">Updated ${new Date(mapped.updatedAt).toLocaleString()}</div><div>${mapped.contentText || ""}</div>${
      mapped.comments.length
        ? `<section><h2>Comments</h2>${mappedComments
            .map((comment) => `<p><strong>${comment.authorName}</strong>: ${comment.body}</p>`)
            .join("")}</section>`
        : ""
    }</article></body></html>`;
    return {
      fileName: `${safeName}.html`,
      contentType: "text/html; charset=utf-8",
      body: html
    };
  },

  async getSharedDocument(publicShareToken: string) {
    const document = await db.document.findFirst({
      where: {
        publicShareToken
      },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 5
        },
        children: {
          select: { id: true, title: true, updatedAt: true },
          orderBy: { updatedAt: "desc" }
        }
      }
    });

    if (!document) {
      throw new Error("Shared document not found.");
    }

    const mapped = mapDocument(document, document.versions);
    const publicComments = mapped.comments.map((comment: DocumentCommentRecord) => ({
      id: comment.id,
      body: comment.body,
      parentCommentId: comment.parentCommentId,
      authorName: comment.authorName,
      createdAt: comment.createdAt
    }));
    return {
      id: mapped.id,
      title: mapped.title,
      excerpt: mapped.excerpt,
      contentText: mapped.contentText,
      content: {
        ...mapped.content,
        comments: publicComments
      },
      comments: publicComments,
      commentCount: mapped.commentCount,
      childCount: document.children.length,
      versionCount: mapped.versionCount,
      updatedAt: mapped.updatedAt,
      shareUrl: mapped.shareUrl,
      publishing: mapped.publishing,
      collaborationSummary: mapped.collaborationSummary
    };
  },

  async createDocument(session: RequestSession, input: CreateDocumentInput) {
    await ensureParent(session, input.parentId);

    const created = await prisma.$transaction(async (tx) => {
      const work = tx as any;
      const contentText = input.contentText ?? getDocumentText(input.content, "");
      const content = normalizeDocumentContent(input.content, contentText, [], input.title);
      const draftForReadiness = {
        id: randomUUID(),
        title: input.title,
        parentId: input.parentId ?? null,
        content,
        contentText,
        publicShareToken: input.publicShareToken ?? null,
        updatedAt: new Date().toISOString(),
        children: [],
        versions: []
      };
      const readiness = buildDocumentReadiness(draftForReadiness);

      if (input.publicShareToken && readiness.blockers.length) {
        throw new Error(`Document is not ready to share: ${readiness.blockers.join(", ")}`);
      }

      const document = await work.document.create({
        data: {
          tenantId: session.tenant.id,
          title: input.title,
          parentId: input.parentId,
          content,
          contentText,
          publicShareToken: input.publicShareToken,
          createdBy: session.user.id,
          updatedBy: session.user.id
        }
      });

      await work.documentVersion.create({
        data: {
          tenantId: session.tenant.id,
          documentId: document.id,
          versionNumber: 1,
          title: document.title,
          content: document.content,
          contentText: document.contentText,
          createdBy: session.user.id
        }
      });

      await work.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "documents.document.create",
          entityType: "document",
          entityId: document.id,
          payload: JSON.stringify({ parentId: document.parentId })
        }
      });

      return document;
    });

    return created;
  },

  async updateDocument(session: RequestSession, documentId: string, input: UpdateDocumentInput) {
    const existing = await db.document.findFirst({
      where: {
        id: documentId,
        tenantId: session.tenant.id
      },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 1
        }
      }
    });

    if (!existing) {
      throw new Error("Document not found.");
    }

    if (input.parentId === documentId) {
      throw new Error("Document cannot be its own parent.");
    }

    await ensureParent(session, input.parentId === undefined ? existing.parentId : input.parentId);

    const updated = await prisma.$transaction(async (tx) => {
      const work = tx as any;
      const comments = extractDocumentComments(existing.content);
      const nextContentText =
        input.contentText ?? getDocumentText(input.content, existing.contentText ?? "");
      const contentSource = isRecord(input.content) ? input.content : isRecord(existing.content) ? existing.content : null;
      const nextContent = contentSource
        ? {
            ...contentSource,
            type: typeof contentSource.type === "string" ? contentSource.type : "doc",
            text: nextContentText,
            comments,
            collaborators: extractDocumentCollaborators(contentSource),
            workflow: extractDocumentWorkflow(contentSource),
            publishing: extractDocumentPublishing(contentSource, input.title ?? existing.title)
          }
        : {
            type: "doc",
            text: nextContentText,
            comments,
            collaborators: extractDocumentCollaborators(existing.content),
            workflow: extractDocumentWorkflow(existing.content),
            publishing: extractDocumentPublishing(existing.content, input.title ?? existing.title)
          };
      const nextPublicShareToken =
        input.publicShareToken === undefined ? existing.publicShareToken : input.publicShareToken;
      const readiness = buildDocumentReadiness({
        ...existing,
        title: input.title ?? existing.title,
        parentId: input.parentId === undefined ? existing.parentId : input.parentId,
        content: nextContent,
        contentText: nextContentText,
        publicShareToken: nextPublicShareToken,
        children: existing.children ?? [],
        versions: existing.versions ?? [],
        updatedAt: new Date().toISOString()
      });

      if (nextPublicShareToken && readiness.blockers.length) {
        throw new Error(`Document is not ready to share: ${readiness.blockers.join(", ")}`);
      }

      const document = await work.document.update({
        where: { id: existing.id },
        data: {
          title: input.title,
          parentId: input.parentId === undefined ? undefined : input.parentId,
          content: input.content === undefined && input.contentText === undefined ? undefined : nextContent,
          contentText: input.contentText === undefined && input.content === undefined ? undefined : nextContentText,
          publicShareToken: input.publicShareToken === undefined ? undefined : input.publicShareToken,
          updatedBy: session.user.id
        }
      });

      await work.documentVersion.create({
        data: {
          tenantId: session.tenant.id,
          documentId: document.id,
          versionNumber: (existing.versions[0]?.versionNumber ?? 0) + 1,
          title: document.title,
          content: document.content,
          contentText: document.contentText,
          createdBy: session.user.id
        }
      });

      await work.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "documents.document.update",
          entityType: "document",
          entityId: document.id,
          payload: JSON.stringify(input)
        }
      });

      return document;
    });

    return updated;
  },

  async createDocumentComment(
    session: RequestSession,
    documentId: string,
    input: CreateDocumentCommentInput
  ) {
    const existing = await db.document.findFirst({
      where: {
        id: documentId,
        tenantId: session.tenant.id
      }
    });

    if (!existing) {
      throw new Error("Document not found.");
    }

    const comments = extractDocumentComments(existing.content);

    if (input.parentCommentId && !comments.some((comment) => comment.id === input.parentCommentId)) {
      throw new Error("Parent comment not found.");
    }

    const createdComment: DocumentCommentRecord = {
      id: randomUUID(),
      body: input.body,
      parentCommentId: input.parentCommentId ?? null,
      authorId: session.user.id,
      authorName: session.user.fullName,
      authorEmail: session.user.email,
      createdAt: new Date().toISOString()
    };

    const updated = await prisma.$transaction(async (tx) => {
      const work = tx as any;
      const document = await work.document.update({
        where: { id: existing.id },
        data: {
          content: normalizeDocumentContent(existing.content, existing.contentText ?? "", [
            ...comments,
            createdComment
          ], existing.title),
          updatedBy: session.user.id
        }
      });

      await work.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "documents.document.comment",
          entityType: "document",
          entityId: document.id,
          payload: JSON.stringify({ parentCommentId: createdComment.parentCommentId })
        }
      });

      return document;
    });

    return mapDocument(updated);
  },

  async updateDocumentShare(
    session: RequestSession,
    documentId: string,
    input: UpdateDocumentShareInput
  ) {
    const existing = await db.document.findFirst({
      where: {
        id: documentId,
        tenantId: session.tenant.id
      }
    });

    if (!existing) {
      throw new Error("Document not found.");
    }

    const updated = await prisma.$transaction(async (tx) => {
      const work = tx as any;
      const publicShareToken =
        input.action === "rotate"
          ? `doc-${randomUUID().replace(/-/g, "").slice(0, 24)}`
          : null;
      const readiness = buildDocumentReadiness({
        ...existing,
        versions: [],
        children: [],
        publicShareToken
      });

      if (publicShareToken && readiness.blockers.length) {
        throw new Error(`Document is not ready to share: ${readiness.blockers.join(", ")}`);
      }

      const document = await work.document.update({
        where: { id: existing.id },
        data: {
          publicShareToken,
          updatedBy: session.user.id
        }
      });

      await work.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "documents.document.share.update",
          entityType: "document",
          entityId: document.id,
          payload: JSON.stringify({ action: input.action, publicShareToken })
        }
      });

      return document;
    });

    return mapDocument(updated);
  },

  async updateDocumentCollaboration(
    session: RequestSession,
    documentId: string,
    input: UpdateDocumentCollaborationInput
  ) {
    const existing = await getDocumentOrThrow(session, documentId);
    const comments = extractDocumentComments(existing.content);
    const nextContent = normalizeDocumentContent(
      {
        ...(isRecord(existing.content) ? existing.content : {}),
        collaborators: input.collaborators.map((collaborator) => ({
          ...collaborator,
          updatedAt: new Date().toISOString()
        })),
        workflow: input.workflow,
        publishing: input.publishing
      },
      existing.contentText ?? "",
      comments,
      existing.title
    );
    const readiness = buildDocumentReadiness({
      ...existing,
      content: nextContent
    });

    if (existing.publicShareToken && readiness.blockers.length) {
      throw new Error(`Document is not ready to share: ${readiness.blockers.join(", ")}`);
    }

    await prisma.$transaction(async (tx) => {
      const work = tx as any;
      await work.document.update({
        where: { id: existing.id },
        data: {
          content: nextContent,
          updatedBy: session.user.id
        }
      });

      await work.documentVersion.create({
        data: {
          tenantId: session.tenant.id,
          documentId: existing.id,
          versionNumber: (existing.versions[0]?.versionNumber ?? 0) + 1,
          title: existing.title,
          content: nextContent,
          contentText: existing.contentText ?? "",
          createdBy: session.user.id
        }
      });

      await work.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "documents.document.collaboration.update",
          entityType: "document",
          entityId: existing.id,
          payload: JSON.stringify({
            collaboratorCount: input.collaborators.length,
            workflow: input.workflow,
            publishing: input.publishing
          })
        }
      });
    });

    return this.getDocumentDetail(session, existing.id);
  },

  async updateDocumentCollaboratorStatus(
    session: RequestSession,
    documentId: string,
    collaboratorId: string,
    input: UpdateDocumentCollaboratorStatusInput
  ) {
    const existing = await getDocumentOrThrow(session, documentId);
    const collaborators = extractDocumentCollaborators(existing.content);
    const updatedCollaborators = collaborators.map((collaborator) =>
      collaborator.id === collaboratorId
        ? { ...collaborator, status: input.status, updatedAt: new Date().toISOString() }
        : collaborator
    );

    if (!updatedCollaborators.some((collaborator) => collaborator.id === collaboratorId)) {
      throw new Error("Document collaborator not found.");
    }

    return this.updateDocumentCollaboration(session, documentId, {
      collaborators: updatedCollaborators,
      workflow: extractDocumentWorkflow(existing.content),
      publishing: extractDocumentPublishing(existing.content, existing.title)
    });
  },

  async restoreDocumentVersion(
    session: RequestSession,
    documentId: string,
    input: RestoreDocumentVersionInput
  ) {
    const existing = await getDocumentOrThrow(session, documentId);
    const version = existing.versions.find((item: any) => item.id === input.versionId);

    if (!version) {
      throw new Error("Document version not found.");
    }

    const latestVersionNumber = existing.versions[0]?.versionNumber ?? 0;
    const content = version.content ?? { type: "doc", text: version.contentText };

    await prisma.$transaction(async (tx) => {
      const work = tx as any;

      await work.document.update({
        where: { id: existing.id },
        data: {
          title: version.title,
          content,
          contentText: version.contentText,
          updatedBy: session.user.id
        }
      });

      await work.documentVersion.create({
        data: {
          tenantId: session.tenant.id,
          documentId: existing.id,
          versionNumber: latestVersionNumber + 1,
          title: version.title,
          content,
          contentText: version.contentText,
          createdBy: session.user.id
        }
      });

      await work.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "documents.version.restore",
          entityType: "document",
          entityId: existing.id,
          payload: JSON.stringify({ restoredVersionId: version.id, restoredVersionNumber: version.versionNumber })
        }
      });
    });

    return this.getDocumentDetail(session, existing.id);
  },

  async deleteDocument(session: RequestSession, documentId: string) {
    const existing = await db.document.findFirst({
      where: {
        id: documentId,
        tenantId: session.tenant.id
      },
      include: {
        children: {
          select: { id: true }
        }
      }
    });

    if (!existing) {
      throw new Error("Document not found.");
    }

    if (existing.children.length) {
      throw new Error("Move or delete child documents first.");
    }

    await prisma.$transaction(async (tx) => {
      const work = tx as any;

      await work.documentVersion.deleteMany({
        where: {
          tenantId: session.tenant.id,
          documentId: existing.id
        }
      });

      await work.document.delete({
        where: { id: existing.id }
      });

      await work.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "documents.document.delete",
          entityType: "document",
          entityId: existing.id,
          payload: JSON.stringify({ title: existing.title, parentId: existing.parentId })
        }
      });
    });
  },

  async duplicateDocument(session: RequestSession, documentId: string) {
    const existing = await getDocumentOrThrow(session, documentId);
    const comments = extractDocumentComments(existing.content);

    const created = await prisma.$transaction(async (tx) => {
      const work = tx as any;
      const document = await work.document.create({
        data: {
          tenantId: session.tenant.id,
          title: `${existing.title} Copy`,
          parentId: existing.parentId,
          content: normalizeDocumentContent(existing.content, existing.contentText ?? "", comments, `${existing.title} Copy`),
          contentText: existing.contentText ?? "",
          publicShareToken: null,
          createdBy: session.user.id,
          updatedBy: session.user.id
        }
      });

      await work.documentVersion.create({
        data: {
          tenantId: session.tenant.id,
          documentId: document.id,
          versionNumber: 1,
          title: document.title,
          content: document.content,
          contentText: document.contentText,
          createdBy: session.user.id
        }
      });

      await work.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "documents.document.duplicate",
          entityType: "document",
          entityId: document.id,
          payload: JSON.stringify({ sourceId: existing.id })
        }
      });

      return document;
    });

    return this.getDocumentDetail(session, created.id);
  },

  async deleteDocumentComment(session: RequestSession, documentId: string, commentId: string) {
    const existing = await db.document.findFirst({
      where: {
        id: documentId,
        tenantId: session.tenant.id
      }
    });

    if (!existing) {
      throw new Error("Document not found.");
    }

    const comments = extractDocumentComments(existing.content);

    if (!comments.some((comment) => comment.id === commentId)) {
      throw new Error("Document comment not found.");
    }

    const nextComments = pruneCommentThread(comments, commentId);

    await prisma.$transaction(async (tx) => {
      const work = tx as any;

      await work.document.update({
        where: { id: existing.id },
        data: {
          content: normalizeDocumentContent(existing.content, existing.contentText ?? "", nextComments, existing.title),
          updatedBy: session.user.id
        }
      });

      await work.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "documents.document.comment.delete",
          entityType: "document",
          entityId: existing.id,
          payload: JSON.stringify({ commentId })
        }
      });
    });

    return this.getDocumentDetail(session, existing.id);
  }
};
