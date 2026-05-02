import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateWriterDocumentInput,
  ListWriterDocumentsQueryInput,
  UpdateWriterCollaboratorInput,
  UpdateWriterDocumentInput,
  UpdateWriterShareInput,
  WriterCollaboratorInput,
  WriterCommentInput,
  WriterExportQueryInput,
  WriterSuiteExportQueryInput,
  WriterTemplateActionInput
} from "./writer.schema";
import {
  applyWriterTemplateToDocument,
  buildWriterChangeEntry,
  findWriterTemplateByName,
  getWriterState,
  getWriterTemplate,
  listWriterTemplates,
  serializeWriterState,
  type WriterCollaboratorRecord,
  type WriterCommentRecord
} from "./writer.utils";

const db = prisma;

function pruneCommentThread(comments: WriterCommentRecord[], commentId: string) {
  return comments.filter((comment) => comment.id !== commentId);
}

function buildExportContent(
  document: {
    title: string;
    contentText: string;
    templateName: string | null;
    status: string;
    updatedAt: Date;
  },
  discussion: WriterCommentRecord[],
  format: WriterExportQueryInput["format"]
) {
  const plainText = document.contentText
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (format === "txt") {
    return [
      document.title,
      `Template: ${document.templateName ?? "Custom document"}`,
      `Status: ${document.status}`,
      `Updated: ${document.updatedAt.toISOString()}`,
      "",
      plainText || "(empty document)",
      "",
      "Comments",
      ...discussion.map((comment) => `- [${comment.kind}] ${comment.authorName}: ${comment.body}`)
    ].join("\n");
  }

  if (format === "md") {
    return [
      `# ${document.title}`,
      `- Template: ${document.templateName ?? "Custom document"}`,
      `- Status: ${document.status}`,
      `- Updated: ${document.updatedAt.toISOString()}`,
      "",
      document.contentText || "*(empty document)*",
      "",
      "## Comments",
      ...discussion.map((comment) => `- **${comment.kind}** ${comment.authorName}: ${comment.body}`)
    ].join("\n");
  }

  return [
    `<article><h1>${document.title}</h1>`,
    `<p><strong>Template:</strong> ${document.templateName ?? "Custom document"}</p>`,
    `<p><strong>Status:</strong> ${document.status}</p>`,
    `<p><strong>Updated:</strong> ${document.updatedAt.toISOString()}</p>`,
    `<section>${document.contentText || "<p>(empty document)</p>"}</section>`,
    `<section><h2>Comments</h2>${discussion.length ? discussion.map((comment) => `<p><strong>${comment.kind}</strong> ${comment.authorName}: ${comment.body}</p>`).join("") : "<p>No comments yet.</p>"}</section>`,
    `</article>`
  ].join("");
}

function toCsvValue(value: unknown) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

function getActorName(session: RequestSession) {
  return session.user.fullName ?? session.user.email;
}

function buildTrackedChange(
  session: RequestSession,
  existing: {
    title: string;
    contentText: string;
    status: string;
    templateName: string | null;
  },
  next: {
    title: string;
    contentText: string;
    status: string;
    templateName: string | null;
  },
  summary?: string
) {
  return buildWriterChangeEntry({
    existing,
    next,
    actor: {
      id: session.user.id,
      name: getActorName(session)
    },
    summary
  });
}

export const writerService = {
  async listTemplates() {
    return listWriterTemplates();
  },

  async getSummary(session: RequestSession) {
    const [totalDocuments, drafts, inReview, published, shared, templated] = await Promise.all([
      db.writerDocument.count({ where: { tenantId: session.tenant.id } }),
      db.writerDocument.count({ where: { tenantId: session.tenant.id, status: "DRAFT" } }),
      db.writerDocument.count({ where: { tenantId: session.tenant.id, status: "REVIEW" } }),
      db.writerDocument.count({ where: { tenantId: session.tenant.id, status: "PUBLISHED" } }),
      db.writerDocument.count({ where: { tenantId: session.tenant.id, shareToken: { not: null } } }),
      db.writerDocument.count({ where: { tenantId: session.tenant.id, templateName: { not: null } } })
    ]);

    return {
      totalDocuments,
      drafts,
      inReview,
      published,
      shared,
      templated
    };
  },

  async listDocuments(session: RequestSession, filters: ListWriterDocumentsQueryInput = {}) {
    return db.writerDocument.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.q
          ? {
              OR: [
                { title: { contains: filters.q } },
                { contentText: { contains: filters.q } },
                { templateName: { contains: filters.q } }
              ]
            }
          : {})
      },
      orderBy: { updatedAt: "desc" }
    });
  },

  async getSuiteReport(session: RequestSession) {
    const documents = await this.listDocuments(session);
    const itemsWithDiscussion = documents.map((document: any) => {
      const state = getWriterState(document.contentJson);
      const comments = state.comments;
      const plainText = document.contentText
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      return {
        ...document,
        collaboratorCount: state.collaborators.length,
        changeCount: state.changes.length,
        commentCount: comments.filter((item) => item.kind === "COMMENT").length,
        reviewNoteCount: comments.filter((item) => item.kind === "REVIEW_NOTE").length,
        wordCount: plainText ? plainText.split(" ").length : 0
      };
    });

    const templateMix = itemsWithDiscussion.reduce((accumulator: Record<string, number>, document: any) => {
      const key = document.templateName ?? "Custom";
      accumulator[key] = (accumulator[key] ?? 0) + 1;
      return accumulator;
    }, {});

    return {
      totals: {
        documents: itemsWithDiscussion.length,
        drafts: itemsWithDiscussion.filter((document: any) => document.status === "DRAFT").length,
        review: itemsWithDiscussion.filter((document: any) => document.status === "REVIEW").length,
        published: itemsWithDiscussion.filter((document: any) => document.status === "PUBLISHED").length,
        shared: itemsWithDiscussion.filter((document: any) => Boolean(document.shareToken)).length,
        collaborators: itemsWithDiscussion.reduce((sum: number, document: any) => sum + document.collaboratorCount, 0),
        trackedChanges: itemsWithDiscussion.reduce((sum: number, document: any) => sum + document.changeCount, 0),
        comments: itemsWithDiscussion.reduce((sum: number, document: any) => sum + document.commentCount, 0),
        reviewNotes: itemsWithDiscussion.reduce((sum: number, document: any) => sum + document.reviewNoteCount, 0)
      },
      templateMix,
      recentDocuments: itemsWithDiscussion.slice(0, 8).map((document: any) => ({
        id: document.id,
        title: document.title,
        status: document.status,
        templateName: document.templateName,
        updatedAt: document.updatedAt,
        shareToken: document.shareToken,
        wordCount: document.wordCount
      }))
    };
  },

  async createDocument(session: RequestSession, input: CreateWriterDocumentInput) {
    const matchedTemplate = findWriterTemplateByName(input.templateName);
    const created = await db.writerDocument.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        contentJson: serializeWriterState({
          comments: [],
          collaborators: [],
          changes: [],
          templateKey: matchedTemplate?.key ?? null
        }),
        ...input
      }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "writer.document.create",
        entityType: "writer_document",
        entityId: created.id
      }
    });
    return created;
  },

  async createDocumentFromTemplate(session: RequestSession, input: WriterTemplateActionInput) {
    const template = getWriterTemplate(input.templateKey);
    if (!template) {
      throw new Error("Writer template not found.");
    }

    const created = await db.writerDocument.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        updatedBy: session.user.id,
        title: template.title,
        contentText: template.contentText,
        templateName: template.templateName,
        status: "DRAFT",
        contentJson: serializeWriterState({
          comments: [],
          collaborators: [],
          changes: [],
          templateKey: template.key
        })
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "writer.document.create_from_template",
        entityType: "writer_document",
        entityId: created.id,
        payload: JSON.stringify({ templateKey: template.key })
      }
    });

    return created;
  },

  async updateDocument(session: RequestSession, id: string, input: UpdateWriterDocumentInput) {
    const existing = await db.writerDocument.findFirst({ where: { id, tenantId: session.tenant.id } });
    if (!existing) throw new Error("Writer document not found.");
    const nextDocument = {
      title: input.title ?? existing.title,
      contentText: input.contentText ?? existing.contentText,
      status: input.status ?? existing.status,
      templateName:
        input.templateName !== undefined ? input.templateName : existing.templateName
    };
    const state = getWriterState(existing.contentJson);
    const matchedTemplate = findWriterTemplateByName(nextDocument.templateName);
    const trackedChange = buildTrackedChange(session, existing, nextDocument);
    const updated = await db.writerDocument.update({
      where: { id },
      data: {
        ...input,
        templateName: nextDocument.templateName,
        contentJson: serializeWriterState({
          ...state,
          templateKey: matchedTemplate?.key ?? null,
          changes: trackedChange ? [trackedChange, ...state.changes].slice(0, 50) : state.changes
        }),
        updatedBy: session.user.id
      }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "writer.document.update",
        entityType: "writer_document",
        entityId: updated.id,
        payload: trackedChange ? JSON.stringify({ changedFields: trackedChange.changedFields }) : null
      }
    });
    return updated;
  },

  async addComment(session: RequestSession, id: string, input: WriterCommentInput) {
    const existing = await db.writerDocument.findFirst({
      where: { id, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Writer document not found.");
    }

    const state = getWriterState(existing.contentJson);
    const comment: WriterCommentRecord = {
      id: randomUUID(),
      body: input.body,
      kind: input.kind,
      authorId: session.user.id,
      authorName: getActorName(session),
      createdAt: new Date().toISOString()
    };

    const updated = await db.writerDocument.update({
      where: { id },
      data: {
        contentJson: serializeWriterState({
          ...state,
          comments: [comment, ...state.comments]
        }),
        updatedBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "writer.document.comment",
        entityType: "writer_document",
        entityId: updated.id,
        payload: JSON.stringify({ kind: input.kind })
      }
    });

    return comment;
  },

  async listComments(session: RequestSession, id: string) {
    const existing = await db.writerDocument.findFirst({
      where: { id, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Writer document not found.");
    }

    return getWriterState(existing.contentJson).comments;
  },

  async listChanges(session: RequestSession, id: string) {
    const existing = await db.writerDocument.findFirst({
      where: { id, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Writer document not found.");
    }

    return getWriterState(existing.contentJson).changes;
  },

  async revertChange(session: RequestSession, id: string, changeId: string) {
    const existing = await db.writerDocument.findFirst({
      where: { id, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Writer document not found.");
    }

    const state = getWriterState(existing.contentJson);
    const change = state.changes.find((item) => item.id === changeId);

    if (!change) {
      throw new Error("Writer change not found.");
    }

    const revertedDocument = {
      title: change.previousTitle,
      contentText: change.previousContentText,
      status: change.previousStatus,
      templateName: change.previousTemplateName
    };
    const revertChange = buildTrackedChange(
      session,
      existing,
      revertedDocument,
      `Reverted to change from ${new Date(change.createdAt).toLocaleString()}`
    );
    const matchedTemplate = findWriterTemplateByName(revertedDocument.templateName);

    const updated = await db.writerDocument.update({
      where: { id },
      data: {
        ...revertedDocument,
        contentJson: serializeWriterState({
          ...state,
          templateKey: matchedTemplate?.key ?? null,
          changes: revertChange ? [revertChange, ...state.changes].slice(0, 50) : state.changes
        }),
        updatedBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "writer.document.change.revert",
        entityType: "writer_document",
        entityId: updated.id,
        payload: JSON.stringify({ changeId })
      }
    });

    return updated;
  },

  async listCollaborators(session: RequestSession, id: string) {
    const existing = await db.writerDocument.findFirst({
      where: { id, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Writer document not found.");
    }

    return getWriterState(existing.contentJson).collaborators;
  },

  async addCollaborator(session: RequestSession, id: string, input: WriterCollaboratorInput) {
    const existing = await db.writerDocument.findFirst({
      where: { id, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Writer document not found.");
    }

    const state = getWriterState(existing.contentJson);
    const email = input.email.trim().toLowerCase();
    if (state.collaborators.some((item) => item.email.toLowerCase() === email)) {
      throw new Error("Writer collaborator already exists.");
    }

    const now = new Date().toISOString();
    const collaborator: WriterCollaboratorRecord = {
      id: randomUUID(),
      name: input.name.trim(),
      email,
      role: input.role,
      status: "INVITED",
      addedAt: now,
      updatedAt: now
    };

    await db.writerDocument.update({
      where: { id },
      data: {
        contentJson: serializeWriterState({
          ...state,
          collaborators: [collaborator, ...state.collaborators]
        }),
        updatedBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "writer.document.collaborator.add",
        entityType: "writer_document",
        entityId: id,
        payload: JSON.stringify({ email, role: collaborator.role })
      }
    });

    return collaborator;
  },

  async updateCollaborator(
    session: RequestSession,
    id: string,
    collaboratorId: string,
    input: UpdateWriterCollaboratorInput
  ) {
    const existing = await db.writerDocument.findFirst({
      where: { id, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Writer document not found.");
    }

    const state = getWriterState(existing.contentJson);
    const current = state.collaborators.find((item) => item.id === collaboratorId);

    if (!current) {
      throw new Error("Writer collaborator not found.");
    }

    const updatedCollaborators = state.collaborators.map((item) =>
      item.id === collaboratorId
        ? {
            ...item,
            role: input.role ?? item.role,
            status: input.status ?? item.status,
            updatedAt: new Date().toISOString()
          }
        : item
    );

    const updated = updatedCollaborators.find((item) => item.id === collaboratorId)!;

    await db.writerDocument.update({
      where: { id },
      data: {
        contentJson: serializeWriterState({
          ...state,
          collaborators: updatedCollaborators
        }),
        updatedBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "writer.document.collaborator.update",
        entityType: "writer_document",
        entityId: id,
        payload: JSON.stringify({ collaboratorId, role: updated.role, status: updated.status })
      }
    });

    return updated;
  },

  async deleteCollaborator(session: RequestSession, id: string, collaboratorId: string) {
    const existing = await db.writerDocument.findFirst({
      where: { id, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Writer document not found.");
    }

    const state = getWriterState(existing.contentJson);

    if (!state.collaborators.some((item) => item.id === collaboratorId)) {
      throw new Error("Writer collaborator not found.");
    }

    await db.writerDocument.update({
      where: { id },
      data: {
        contentJson: serializeWriterState({
          ...state,
          collaborators: state.collaborators.filter((item) => item.id !== collaboratorId)
        }),
        updatedBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "writer.document.collaborator.delete",
        entityType: "writer_document",
        entityId: id,
        payload: JSON.stringify({ collaboratorId })
      }
    });
  },

  async applyTemplate(session: RequestSession, id: string, input: WriterTemplateActionInput) {
    const existing = await db.writerDocument.findFirst({
      where: { id, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Writer document not found.");
    }

    const template = getWriterTemplate(input.templateKey);
    if (!template) {
      throw new Error("Writer template not found.");
    }

    const state = getWriterState(existing.contentJson);
    const nextDocument = {
      ...applyWriterTemplateToDocument(existing, template),
      status: existing.status
    };
    const trackedChange = buildTrackedChange(
      session,
      existing,
      nextDocument,
      `Applied template ${template.name}`
    );

    const updated = await db.writerDocument.update({
      where: { id },
      data: {
        title: nextDocument.title,
        contentText: nextDocument.contentText,
        templateName: nextDocument.templateName,
        contentJson: serializeWriterState({
          ...state,
          templateKey: template.key,
          changes: trackedChange ? [trackedChange, ...state.changes].slice(0, 50) : state.changes
        }),
        updatedBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "writer.document.template.apply",
        entityType: "writer_document",
        entityId: updated.id,
        payload: JSON.stringify({ templateKey: template.key })
      }
    });

    return updated;
  },

  async exportDocument(session: RequestSession, id: string, input: WriterExportQueryInput) {
    const existing = await db.writerDocument.findFirst({
      where: { id, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Writer document not found.");
    }

    const comments = getWriterState(existing.contentJson).comments;
    return {
      filename: `${existing.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "writer-document"}.${input.format}`,
      contentType:
        input.format === "txt" ? "text/plain; charset=utf-8" : input.format === "md" ? "text/markdown; charset=utf-8" : "text/html; charset=utf-8",
      body: buildExportContent(existing, comments, input.format)
    };
  },
  async exportData(session: RequestSession, input: WriterSuiteExportQueryInput) {
    const [documents, report] = await Promise.all([
      this.listDocuments(session),
      this.getSuiteReport(session)
    ]);
    const generatedAt = new Date().toISOString();

    const rows = documents.map((document: any) => {
      const state = getWriterState(document.contentJson);
      const comments = state.comments;
      const plainText = document.contentText
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      return {
        title: document.title,
        status: document.status,
        templateName: document.templateName ?? "Custom",
        shared: document.shareToken ? "Yes" : "No",
        updatedAt: document.updatedAt,
        wordCount: plainText ? plainText.split(" ").length : 0,
        collaborators: state.collaborators.length,
        trackedChanges: state.changes.length,
        comments: comments.filter((item) => item.kind === "COMMENT").length,
        reviewNotes: comments.filter((item) => item.kind === "REVIEW_NOTE").length
      };
    });

    const summary = {
      generatedAt,
      tenantId: session.tenant.id,
      totals: report.totals
    };

    if (input.format === "json") {
      return {
        format: "json" as const,
        filename: `writer-suite-${generatedAt.slice(0, 10)}.json`,
        content: JSON.stringify(
          {
            summary,
            report,
            documents: rows
          },
          null,
          2
        ),
        summary
      };
    }

    return {
      format: "csv" as const,
      filename: `writer-suite-${generatedAt.slice(0, 10)}.csv`,
      content: [
        ["Title", "Status", "Template", "Shared", "Updated", "Words", "Collaborators", "Tracked changes", "Comments", "Review notes"].join(","),
        ...rows.map((row) =>
          [
            toCsvValue(row.title),
            toCsvValue(row.status),
            toCsvValue(row.templateName),
            toCsvValue(row.shared),
            toCsvValue(row.updatedAt),
            toCsvValue(row.wordCount),
            toCsvValue(row.collaborators),
            toCsvValue(row.trackedChanges),
            toCsvValue(row.comments),
            toCsvValue(row.reviewNotes)
          ].join(",")
        )
      ].join("\n"),
      summary
    };
  },

  async getDocumentReport(session: RequestSession, id: string) {
    const existing = await db.writerDocument.findFirst({
      where: { id, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Writer document not found.");
    }

    const state = getWriterState(existing.contentJson);
    const comments = state.comments;
    const headingMatches = Array.from(existing.contentText.matchAll(/<h[1-6][^>]*>(.*?)<\/h[1-6]>/gi)).map((match) =>
      match[1].replace(/<[^>]+>/g, "").trim()
    );
    const plainText = existing.contentText
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const wordCount = plainText ? plainText.split(" ").length : 0;

    return {
      document: {
        id: existing.id,
        title: existing.title,
        status: existing.status,
        templateName: existing.templateName,
        shareToken: existing.shareToken,
        updatedAt: existing.updatedAt.toISOString()
      },
      totals: {
        words: wordCount,
        headings: headingMatches.length,
        collaborators: state.collaborators.length,
        trackedChanges: state.changes.length,
        comments: comments.filter((item) => item.kind === "COMMENT").length,
        reviewNotes: comments.filter((item) => item.kind === "REVIEW_NOTE").length
      },
      outline: headingMatches.slice(0, 12),
      recentComments: comments.slice(0, 5),
      recentChanges: state.changes.slice(0, 5)
    };
  },

  async duplicateDocument(session: RequestSession, id: string) {
    const existing = await db.writerDocument.findFirst({
      where: { id, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Writer document not found.");
    }

    const existingState = getWriterState(existing.contentJson);
    const created = await db.writerDocument.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        updatedBy: session.user.id,
        title: `${existing.title} Copy`,
        contentText: existing.contentText,
        contentJson: serializeWriterState({
          comments: [],
          collaborators: [],
          changes: [],
          templateKey: existingState.templateKey
        }) as Prisma.InputJsonValue,
        templateName: existing.templateName,
        status: "DRAFT"
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "writer.document.duplicate",
        entityType: "writer_document",
        entityId: created.id,
        payload: JSON.stringify({ sourceId: existing.id })
      }
    });

    return created;
  },

  async deleteComment(session: RequestSession, id: string, commentId: string) {
    const existing = await db.writerDocument.findFirst({
      where: { id, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Writer document not found.");
    }

    const state = getWriterState(existing.contentJson);

    if (!state.comments.some((comment) => comment.id === commentId)) {
      throw new Error("Writer comment not found.");
    }

    const updated = await db.writerDocument.update({
      where: { id },
      data: {
        contentJson: serializeWriterState({
          ...state,
          comments: pruneCommentThread(state.comments, commentId)
        }),
        updatedBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "writer.document.comment.delete",
        entityType: "writer_document",
        entityId: updated.id,
        payload: JSON.stringify({ commentId })
      }
    });

    return updated;
  },

  async deleteDocument(session: RequestSession, id: string) {
    const existing = await db.writerDocument.findFirst({
      where: { id, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Writer document not found.");
    }

    await db.writerDocument.delete({
      where: { id: existing.id }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "writer.document.delete",
        entityType: "writer_document",
        entityId: existing.id,
        payload: JSON.stringify({ title: existing.title })
      }
    });
  },

  async updateShare(session: RequestSession, id: string, input: UpdateWriterShareInput) {
    const existing = await db.writerDocument.findFirst({
      where: { id, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Writer document not found.");
    }

    const updated = await db.writerDocument.update({
      where: { id },
      data: {
        shareToken: input.action === "rotate" ? randomUUID() : null,
        updatedBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "writer.document.share",
        entityType: "writer_document",
        entityId: updated.id,
        payload: JSON.stringify({ action: input.action })
      }
    });

    return updated;
  },

  async getPublicDocument(shareToken: string) {
    const document = await db.writerDocument.findFirst({
      where: { shareToken }
    });

    if (!document) {
      throw new Error("Writer document not found.");
    }

    return document;
  }
};
