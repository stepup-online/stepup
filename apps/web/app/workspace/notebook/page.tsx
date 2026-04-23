"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type NotebookNote = {
  id: string;
  title: string;
  content: string;
  noteType: string;
  color: string | null;
  tags: string[] | null;
  reminderAt: string | null;
  isPublic: boolean;
  updatedAt: string;
};

type NotebookReport = {
  note: {
    id: string;
    title: string;
    noteType: string;
    isPublic: boolean;
    reminderAt: string | null;
    updatedAt: string;
  };
  totals: {
    words: number;
    tags: number;
    checklistItems: number;
    hasReminder: boolean;
  };
  tags: string[];
  preview: string;
};

type NotebookSuiteReport = {
  totals: {
    notes: number;
    public: number;
    overdue: number;
    scheduled: number;
    reminders: number;
  };
  noteTypeMix: Record<string, number>;
  recentNotes: NotebookNote[];
  reminderQueue: NotebookNote[];
};

type NotebookSuiteExportResponse = {
  format: "json" | "csv";
  filename: string;
  content: string;
  summary: {
    generatedAt: string;
    tenantId: string;
    totals: NotebookSuiteReport["totals"];
  };
};

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

const reminderStates = ["ALL", "SCHEDULED", "OVERDUE", "NONE"] as const;

export default function WorkspaceNotebookPage() {
  const [notes, setNotes] = useState<NotebookNote[]>([]);
  const [selectedNoteId, setSelectedNoteId] = useState("");
  const [query, setQuery] = useState("");
  const [noteType, setNoteType] = useState("");
  const [reminderState, setReminderState] =
    useState<(typeof reminderStates)[number]>("ALL");
  const [message, setMessage] = useState<string | null>(null);
  const [report, setReport] = useState<NotebookReport | null>(null);
  const [suiteReport, setSuiteReport] = useState<NotebookSuiteReport | null>(null);

  const activeNote = useMemo(
    () => notes.find((note) => note.id === selectedNoteId) ?? notes[0] ?? null,
    [notes, selectedNoteId]
  );

  async function load(nextNoteId?: string) {
    const token = getAuthToken();
    if (!token) return;

    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (noteType) params.set("noteType", noteType);
    if (reminderState !== "ALL") params.set("reminderState", reminderState);
    const querySuffix = params.toString() ? `?${params.toString()}` : "";

    const [result, nextSuiteReport] = await Promise.all([
      authorizedRequest<NotebookNote[]>(
        `/api/v1/notebook/notes${querySuffix}`,
        token
      ),
      authorizedRequest<NotebookSuiteReport>("/api/v1/notebook/report", token)
    ]);
    setNotes(result);
    setSuiteReport(nextSuiteReport);
    const selected = result.some((note) => note.id === (nextNoteId || selectedNoteId))
      ? (nextNoteId || selectedNoteId)
      : result[0]?.id ?? "";
    setSelectedNoteId(selected);
    if (selected) {
      const nextReport = await authorizedRequest<NotebookReport>(
        `/api/v1/notebook/notes/${selected}/report`,
        token
      );
      setReport(nextReport);
    } else {
      setReport(null);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCreate(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating note...");
    await authorizedRequest("/api/v1/notebook/notes", token, {
      method: "POST",
      body: JSON.stringify({
        title: String(formData.get("title") ?? "").trim(),
        content: String(formData.get("content") ?? "").trim(),
        noteType: String(formData.get("noteType") ?? "TEXT"),
        color: String(formData.get("color") ?? "").trim() || undefined,
        tags: String(formData.get("tags") ?? "")
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        reminderAt: String(formData.get("reminderAt") ?? "").trim()
          ? new Date(String(formData.get("reminderAt"))).toISOString()
          : undefined
      })
    });
    setMessage("Note created.");
    await load();
  }

  async function handlePublicToggle(note: NotebookNote) {
    const token = getAuthToken();
    if (!token) return;
    setMessage(note.isPublic ? "Removing public access..." : "Making note public...");
    await authorizedRequest(`/api/v1/notebook/notes/${note.id}`, token, {
      method: "PUT",
      body: JSON.stringify({
        isPublic: !note.isPublic
      })
    });
    setMessage(note.isPublic ? "Public access removed." : "Public note link is ready.");
    await load(note.id);
  }

  async function handleReminderClear(note: NotebookNote) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Clearing reminder...");
    await authorizedRequest(`/api/v1/notebook/notes/${note.id}`, token, {
      method: "PUT",
      body: JSON.stringify({
        reminderAt: null
      })
    });
    setMessage("Reminder cleared.");
    await load(note.id);
  }

  async function handleCopyShareLink(note: NotebookNote) {
    if (typeof window === "undefined") return;
    const shareUrl = `${window.location.origin}/notebook/${note.id}`;
    try {
      await window.navigator.clipboard.writeText(shareUrl);
      setMessage("Public note link copied.");
    } catch {
      setMessage("Unable to copy link right now.");
    }
  }

  async function handleExport(note: NotebookNote, format: "txt" | "json") {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Preparing note export...");
    const response = await fetch(
      `/api/v1/notebook/notes/${note.id}/export?format=${format}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!response.ok) {
      setMessage("Unable to export note right now.");
      return;
    }
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `stepup-note-${note.id}.${format}`;
    link.click();
    window.URL.revokeObjectURL(url);
    setMessage("Note export downloaded.");
  }

  async function handleSuiteExport(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Preparing notebook suite export...");
    try {
      const payload = await authorizedRequest<NotebookSuiteExportResponse>(`/api/v1/notebook/export?format=${format}`, token);
      downloadFile(payload.filename, payload.content, format === "json" ? "application/json" : "text/csv;charset=utf-8");
      setMessage("Notebook suite export downloaded.");
    } catch {
      setMessage("Unable to export notebook suite right now.");
    }
  }

  async function handleDelete(note: NotebookNote) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Deleting note...");
    await authorizedRequest(`/api/v1/notebook/notes/${note.id}`, token, {
      method: "DELETE"
    });
    setMessage("Note deleted.");
    await load();
  }

  const overdueCount = notes.filter(
    (note) => note.reminderAt && new Date(note.reminderAt).getTime() < Date.now()
  ).length;
  const publicCount = notes.filter((note) => note.isPublic).length;

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Notebook</div>
          <h1>Capture notes, schedule reminders, and share selected cards publicly.</h1>
          <p>
            Notebook now supports quick filtering, reminder visibility, and public note links for
            the notes you choose to share, plus suite reporting and export.
          </p>
          <div className="hero-actions">
            <button className="button button-primary" type="button" onClick={() => void handleSuiteExport("json")}>
              Export Suite JSON
            </button>
            <button className="button button-secondary" type="button" onClick={() => void handleSuiteExport("csv")}>
              Export Suite CSV
            </button>
            <Link className="button button-primary" href="/workspace/todo">
              Open Todo
            </Link>
            <Link className="button button-secondary" href="/workspace">
              Workspace
            </Link>
          </div>
        </div>
      </section>
      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">New note</div>
          <h2>Capture note</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreate(fd)}>
            <label className="field">
              <span>Title</span>
              <input name="title" placeholder="Meeting recap" required />
            </label>
            <label className="field">
              <span>Type</span>
              <select name="noteType" defaultValue="TEXT">
                <option value="TEXT">Text</option>
                <option value="CHECKLIST">Checklist</option>
                <option value="CODE">Code</option>
                <option value="AUDIO">Audio</option>
              </select>
            </label>
            <label className="field">
              <span>Color</span>
              <input name="color" placeholder="#f5e8d8" />
            </label>
            <label className="field">
              <span>Reminder</span>
              <input name="reminderAt" type="datetime-local" />
            </label>
            <label className="field">
              <span>Tags</span>
              <input name="tags" placeholder="meeting, product" />
            </label>
            <label className="field">
              <span>Content</span>
              <textarea
                name="content"
                rows={6}
                placeholder="Summarize the key discussion points."
                required
              />
            </label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-primary" type="submit">
              Create note
            </button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Filter notes</div>
          <h2>Find faster</h2>
          <div className="auth-form workspace-form">
            <label className="field">
              <span>Search</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search title or content"
              />
            </label>
            <label className="field">
              <span>Type</span>
              <select value={noteType} onChange={(event) => setNoteType(event.target.value)}>
                <option value="">All types</option>
                <option value="TEXT">Text</option>
                <option value="CHECKLIST">Checklist</option>
                <option value="CODE">Code</option>
                <option value="AUDIO">Audio</option>
              </select>
            </label>
            <label className="field">
              <span>Reminder state</span>
              <select
                value={reminderState}
                onChange={(event) =>
                  setReminderState(event.target.value as (typeof reminderStates)[number])
                }
              >
                {reminderStates.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <div className="workspace-inline-actions">
              <button className="button button-secondary" type="button" onClick={() => void load()}>
                Apply filters
              </button>
              <button
                className="button button-secondary"
                type="button"
                onClick={() => {
                  setQuery("");
                  setNoteType("");
                  setReminderState("ALL");
                  setTimeout(() => void load(), 0);
                }}
              >
                Reset
              </button>
            </div>
            <div className="workspace-list">
              <div className="workspace-list-item">
                <div>
                  <strong>{notes.length}</strong>
                  <p>Visible notes</p>
                </div>
                <span>{publicCount} public</span>
              </div>
              <div className="workspace-list-item">
                <div>
                  <strong>{overdueCount}</strong>
                  <p>Overdue reminders</p>
                </div>
                <span>{notes.filter((note) => note.reminderAt).length} scheduled</span>
              </div>
              <div className="workspace-list-item">
                <div>
                  <strong>{suiteReport?.totals.notes ?? 0}</strong>
                  <p>Total notes</p>
                </div>
                <span>{suiteReport?.totals.reminders ?? 0} reminders</span>
              </div>
            </div>
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Notebook</div>
          <h2>Notes</h2>
          <div className="workspace-list">
            {notes.length ? (
              notes.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  className={`workspace-list-item workspace-list-button${
                    activeNote?.id === note.id ? " is-active" : ""
                  }`}
                  onClick={() => setSelectedNoteId(note.id)}
                >
                  <div>
                    <strong>{note.title}</strong>
                    <p>
                      {note.noteType} | {(note.tags ?? []).join(", ") || "No tags"}
                    </p>
                    <p>{note.content.slice(0, 120)}</p>
                  </div>
                  <span>
                    {note.reminderAt
                      ? new Date(note.reminderAt).toLocaleString()
                      : note.isPublic
                        ? "Public"
                        : "Private"}
                  </span>
                </button>
              ))
            ) : (
              <p className="muted">No notes yet.</p>
            )}
          </div>

          {activeNote ? (
            <div className="workspace-list">
              <div className="workspace-list-item">
                <div>
                  <strong>{activeNote.title}</strong>
                  <p>{activeNote.content}</p>
                </div>
                <span>{activeNote.color ?? "#f5e8d8"}</span>
              </div>
              {report ? (
                <div className="workspace-metrics">
                  <div>
                    <strong>Words</strong>
                    <p>{report.totals.words}</p>
                  </div>
                  <div>
                    <strong>Tags</strong>
                    <p>{report.totals.tags}</p>
                  </div>
                  <div>
                    <strong>Checklist items</strong>
                    <p>{report.totals.checklistItems}</p>
                  </div>
                  <div>
                    <strong>Updated</strong>
                    <p>{new Date(report.note.updatedAt).toLocaleDateString()}</p>
                  </div>
                </div>
              ) : null}
              <div className="workspace-inline-actions">
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void handlePublicToggle(activeNote)}
                >
                  {activeNote.isPublic ? "Make private" : "Make public"}
                </button>
                {activeNote.isPublic ? (
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => void handleCopyShareLink(activeNote)}
                  >
                    Copy share link
                  </button>
                ) : null}
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void handleExport(activeNote, "txt")}
                >
                  Export TXT
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void handleExport(activeNote, "json")}
                >
                  Export JSON
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void handleDelete(activeNote)}
                >
                  Delete note
                </button>
                {activeNote.reminderAt ? (
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => void handleReminderClear(activeNote)}
                  >
                    Clear reminder
                  </button>
                ) : null}
              </div>
              {activeNote.isPublic ? (
                <p className="muted">
                  Public note URL: <code>/notebook/{activeNote.id}</code>
                </p>
              ) : null}
              {report?.tags.length ? (
                <p className="muted">Tags: {report.tags.join(", ")}</p>
              ) : null}
            </div>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Notebook report</div>
          <h2>Suite activity</h2>
          {suiteReport ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Public</strong><p>{suiteReport.totals.public}</p></div>
                <div><strong>Scheduled</strong><p>{suiteReport.totals.scheduled}</p></div>
                <div><strong>Overdue</strong><p>{suiteReport.totals.overdue}</p></div>
                <div><strong>Types</strong><p>{Object.keys(suiteReport.noteTypeMix).length}</p></div>
              </div>
              <div className="workspace-list">
                {Object.entries(suiteReport.noteTypeMix).map(([noteKind, count]) => (
                  <div className="workspace-list-item" key={noteKind}>
                    <div>
                      <strong>{noteKind}</strong>
                      <p>Note type mix</p>
                    </div>
                    <span>{count}</span>
                  </div>
                ))}
              </div>
              <div className="workspace-list" style={{ marginTop: "1rem" }}>
                {suiteReport.reminderQueue.length ? suiteReport.reminderQueue.map((note) => (
                  <div className="workspace-list-item" key={`reminder-${note.id}`}>
                    <div>
                      <strong>{note.title}</strong>
                      <p>{note.noteType}</p>
                    </div>
                    <span>{note.reminderAt ? new Date(note.reminderAt).toLocaleString("en-IN") : "No reminder"}</span>
                  </div>
                )) : <p className="muted">No reminder queue items.</p>}
              </div>
            </>
          ) : (
            <p className="muted">No notebook report available.</p>
          )}
        </article>
      </section>
    </SiteFrame>
  );
}
