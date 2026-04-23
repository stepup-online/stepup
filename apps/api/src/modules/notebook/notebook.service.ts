import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateNotebookNoteInput,
  ExportNotebookNoteQueryInput,
  ExportNotebookSuiteQueryInput,
  UpdateNotebookNoteInput
} from "./notebook.schema";

const db = prisma as any;

export const notebookService = {
  async listNotes(
    session: RequestSession,
    filters?: {
      query?: string;
      noteType?: string;
      reminderState?: "ALL" | "SCHEDULED" | "OVERDUE" | "NONE";
    }
  ) {
    const now = new Date();
    return db.notebookNote.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(filters?.noteType ? { noteType: filters.noteType } : {}),
        ...(filters?.query
          ? {
              OR: [
                { title: { contains: filters.query } },
                { content: { contains: filters.query } }
              ]
            }
          : {}),
        ...(filters?.reminderState === "SCHEDULED"
          ? { reminderAt: { gte: now } }
          : filters?.reminderState === "OVERDUE"
            ? { reminderAt: { lt: now } }
            : filters?.reminderState === "NONE"
              ? { reminderAt: null }
              : {})
      },
      orderBy: [{ reminderAt: "asc" }, { updatedAt: "desc" }]
    });
  },
  async createNote(session: RequestSession, input: CreateNotebookNoteInput) {
    const created = await db.notebookNote.create({ data: { tenantId: session.tenant.id, createdBy: session.user.id, ...input, tags: input.tags, reminderAt: input.reminderAt ? new Date(input.reminderAt) : undefined } });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "notebook.note.create", entityType: "notebook_note", entityId: created.id } });
    return created;
  },
  async updateNote(session: RequestSession, id: string, input: UpdateNotebookNoteInput) {
    const existing = await db.notebookNote.findFirst({ where: { id, tenantId: session.tenant.id } });
    if (!existing) throw new Error("Notebook note not found.");
    const updated = await db.notebookNote.update({
      where: { id },
      data: {
        title: input.title,
        content: input.content,
        noteType: input.noteType,
        color: input.color,
        tags: input.tags,
        reminderAt:
          input.reminderAt === null ? null : input.reminderAt ? new Date(input.reminderAt) : undefined,
        isPublic: input.isPublic
      }
    });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "notebook.note.update", entityType: "notebook_note", entityId: updated.id } });
    return updated;
  },
  async getReport(session: RequestSession, id: string) {
    const existing = await db.notebookNote.findFirst({ where: { id, tenantId: session.tenant.id } });
    if (!existing) throw new Error("Notebook note not found.");

    const words = existing.content.trim() ? existing.content.trim().split(/\s+/).length : 0;
    const checklistItems = existing.noteType === "CHECKLIST"
      ? existing.content.split("\n").filter((line: string) => line.trim().length > 0).length
      : 0;

    return {
      note: {
        id: existing.id,
        title: existing.title,
        noteType: existing.noteType,
        isPublic: existing.isPublic,
        reminderAt: existing.reminderAt ? existing.reminderAt.toISOString() : null,
        updatedAt: existing.updatedAt.toISOString()
      },
      totals: {
        words,
        tags: Array.isArray(existing.tags) ? existing.tags.length : 0,
        checklistItems,
        hasReminder: Boolean(existing.reminderAt)
      },
      tags: Array.isArray(existing.tags) ? existing.tags : [],
      preview: existing.content.slice(0, 400)
    };
  },
  async getSuiteReport(session: RequestSession) {
    const notes = await this.listNotes(session);
    const publicNotes = notes.filter((note: any) => note.isPublic).length;
    const overdueNotes = notes.filter((note: any) => note.reminderAt && new Date(note.reminderAt).getTime() < Date.now()).length;
    const scheduledNotes = notes.filter((note: any) => note.reminderAt && new Date(note.reminderAt).getTime() >= Date.now()).length;
    const noteTypeMix = notes.reduce((accumulator: Record<string, number>, note: any) => {
      accumulator[note.noteType] = (accumulator[note.noteType] ?? 0) + 1;
      return accumulator;
    }, {});

    return {
      totals: {
        notes: notes.length,
        public: publicNotes,
        overdue: overdueNotes,
        scheduled: scheduledNotes,
        reminders: notes.filter((note: any) => Boolean(note.reminderAt)).length
      },
      noteTypeMix,
      recentNotes: notes.slice(0, 8),
      reminderQueue: notes
        .filter((note: any) => Boolean(note.reminderAt))
        .sort((left: any, right: any) => {
          const leftAt = left.reminderAt ? new Date(left.reminderAt).getTime() : Number.MAX_SAFE_INTEGER;
          const rightAt = right.reminderAt ? new Date(right.reminderAt).getTime() : Number.MAX_SAFE_INTEGER;
          return leftAt - rightAt;
        })
        .slice(0, 8)
    };
  },
  async exportData(session: RequestSession, query: ExportNotebookSuiteQueryInput) {
    const [notes, report] = await Promise.all([this.listNotes(session), this.getSuiteReport(session)]);
    const generatedAt = new Date().toISOString();
    const rows = notes.map((note: any) => ({
      title: note.title,
      noteType: note.noteType,
      isPublic: note.isPublic ? "Yes" : "No",
      reminderAt: note.reminderAt ?? "",
      tags: Array.isArray(note.tags) ? note.tags.join(" | ") : "",
      updatedAt: note.updatedAt,
      preview: String(note.content ?? "").slice(0, 200)
    }));

    const summary = {
      generatedAt,
      tenantId: session.tenant.id,
      totals: report.totals
    };

    if (query.format === "json") {
      return {
        format: "json" as const,
        filename: `notebook-suite-${generatedAt.slice(0, 10)}.json`,
        content: JSON.stringify(
          {
            summary,
            report,
            notes
          },
          null,
          2
        ),
        summary
      };
    }

    return {
      format: "csv" as const,
      filename: `notebook-suite-${generatedAt.slice(0, 10)}.csv`,
      content: [
        ["Title", "Type", "Public", "Reminder", "Tags", "Updated", "Preview"].join(","),
        ...rows.map((row: Record<string, unknown>) =>
          [
            `"${String(row.title ?? "").replace(/"/g, "\"\"")}"`,
            `"${String(row.noteType ?? "").replace(/"/g, "\"\"")}"`,
            `"${String(row.isPublic ?? "").replace(/"/g, "\"\"")}"`,
            `"${String(row.reminderAt ?? "").replace(/"/g, "\"\"")}"`,
            `"${String(row.tags ?? "").replace(/"/g, "\"\"")}"`,
            `"${String(row.updatedAt ?? "").replace(/"/g, "\"\"")}"`,
            `"${String(row.preview ?? "").replace(/"/g, "\"\"")}"`
          ].join(",")
        )
      ].join("\n"),
      summary
    };
  },
  async exportNote(session: RequestSession, id: string, format: ExportNotebookNoteQueryInput["format"]) {
    const existing = await db.notebookNote.findFirst({ where: { id, tenantId: session.tenant.id } });
    if (!existing) throw new Error("Notebook note not found.");

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "notebook.note.export",
        entityType: "notebook_note",
        entityId: existing.id,
        payload: JSON.stringify({ format })
      }
    });

    if (format === "json") {
      return JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          note: {
            ...existing,
            reminderAt: existing.reminderAt ? existing.reminderAt.toISOString() : null
          }
        },
        null,
        2
      );
    }

    return [
      existing.title,
      `Type: ${existing.noteType}`,
      `Public: ${existing.isPublic ? "Yes" : "No"}`,
      existing.reminderAt ? `Reminder: ${existing.reminderAt.toISOString()}` : "Reminder: None",
      Array.isArray(existing.tags) && existing.tags.length ? `Tags: ${existing.tags.join(", ")}` : "Tags: None",
      "",
      existing.content
    ].join("\n");
  },
  async deleteNote(session: RequestSession, id: string) {
    const existing = await db.notebookNote.findFirst({ where: { id, tenantId: session.tenant.id } });
    if (!existing) throw new Error("Notebook note not found.");
    await db.notebookNote.delete({ where: { id: existing.id } });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "notebook.note.delete",
        entityType: "notebook_note",
        entityId: existing.id,
        payload: JSON.stringify({ title: existing.title })
      }
    });
  },
  async getPublicNote(id: string) {
    const note = await db.notebookNote.findFirst({
      where: {
        id,
        isPublic: true
      }
    });
    if (!note) throw new Error("Notebook note not found.");
    return note;
  }
};
