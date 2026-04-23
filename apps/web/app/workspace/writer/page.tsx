"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { RichTextEditor } from "../../../components/rich-text-editor";
import { SiteFrame } from "../../../components/site-frame";
import { apiBase, authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type WriterDocument = {
  id: string;
  title: string;
  contentText: string;
  status: string;
  templateName: string | null;
  shareToken: string | null;
  updatedAt: string;
};

type WriterComment = {
  id: string;
  body: string;
  kind: "COMMENT" | "REVIEW_NOTE";
  authorId: string;
  authorName: string;
  createdAt: string;
};

type WriterSummary = {
  totalDocuments: number;
  drafts: number;
  inReview: number;
  published: number;
  shared: number;
  templated: number;
};

type WriterReport = {
  document: {
    id: string;
    title: string;
    status: string;
    templateName: string | null;
    shareToken: string | null;
    updatedAt: string;
  };
  totals: {
    words: number;
    headings: number;
    collaborators: number;
    trackedChanges: number;
    comments: number;
    reviewNotes: number;
  };
  outline: string[];
  recentComments: WriterComment[];
  recentChanges: WriterChange[];
};

type WriterSuiteReport = {
  totals: {
    documents: number;
    drafts: number;
    review: number;
    published: number;
    shared: number;
    collaborators: number;
    trackedChanges: number;
    comments: number;
    reviewNotes: number;
  };
  templateMix: Record<string, number>;
  recentDocuments: Array<{
    id: string;
    title: string;
    status: string;
    templateName: string | null;
    updatedAt: string;
    shareToken: string | null;
    wordCount: number;
  }>;
};

type WriterSuiteExportResponse = {
  format: "json" | "csv";
  filename: string;
  content: string;
  summary: {
    generatedAt: string;
    tenantId: string;
    totals: WriterSuiteReport["totals"];
  };
};

type WriterTemplate = {
  key: string;
  name: string;
  category: string;
  description: string;
  title: string;
  templateName: string;
  contentText: string;
};

type WriterChange = {
  id: string;
  authorId: string;
  authorName: string;
  createdAt: string;
  summary: string;
  changedFields: string[];
  previousTitle: string;
  previousContentText: string;
  previousStatus: string;
  previousTemplateName: string | null;
  nextTitle: string;
  nextContentText: string;
  nextStatus: string;
  nextTemplateName: string | null;
};

type WriterCollaborator = {
  id: string;
  name: string;
  email: string;
  role: "EDITOR" | "REVIEWER" | "APPROVER";
  status: "INVITED" | "ACTIVE" | "CHANGES_REQUESTED";
  addedAt: string;
  updatedAt: string;
};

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

const writerStatuses = ["DRAFT", "REVIEW", "PUBLISHED"] as const;

export default function WorkspaceWriterPage() {
  const [documents, setDocuments] = useState<WriterDocument[]>([]);
  const [summary, setSummary] = useState<WriterSummary | null>(null);
  const [activeDocumentId, setActiveDocumentId] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [isAddingComment, setIsAddingComment] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [comments, setComments] = useState<WriterComment[]>([]);
  const [report, setReport] = useState<WriterReport | null>(null);
  const [suiteReport, setSuiteReport] = useState<WriterSuiteReport | null>(null);
  const [templates, setTemplates] = useState<WriterTemplate[]>([]);
  const [changes, setChanges] = useState<WriterChange[]>([]);
  const [collaborators, setCollaborators] = useState<WriterCollaborator[]>([]);

  const activeDocument = useMemo(
    () => documents.find((document) => document.id === activeDocumentId) ?? documents[0] ?? null,
    [documents, activeDocumentId]
  );

  async function loadComments(documentId?: string) {
    const token = getAuthToken();
    if (!token || !documentId) {
      setComments([]);
      return;
    }

    try {
      const result = await authorizedRequest<WriterComment[]>(`/api/v1/writer/documents/${documentId}/comments`, token);
      setComments(result);
    } catch {
      setComments([]);
    }
  }

  async function loadReport(documentId?: string) {
    const token = getAuthToken();
    if (!token || !documentId) {
      setReport(null);
      return;
    }

    try {
      const result = await authorizedRequest<WriterReport>(`/api/v1/writer/documents/${documentId}/report`, token);
      setReport(result);
    } catch {
      setReport(null);
    }
  }

  async function loadTemplates() {
    const token = getAuthToken();
    if (!token) {
      setTemplates([]);
      return;
    }

    try {
      const result = await authorizedRequest<WriterTemplate[]>("/api/v1/writer/templates", token);
      setTemplates(result);
    } catch {
      setTemplates([]);
    }
  }

  async function loadChanges(documentId?: string) {
    const token = getAuthToken();
    if (!token || !documentId) {
      setChanges([]);
      return;
    }

    try {
      const result = await authorizedRequest<WriterChange[]>(`/api/v1/writer/documents/${documentId}/changes`, token);
      setChanges(result);
    } catch {
      setChanges([]);
    }
  }

  async function loadCollaborators(documentId?: string) {
    const token = getAuthToken();
    if (!token || !documentId) {
      setCollaborators([]);
      return;
    }

    try {
      const result = await authorizedRequest<WriterCollaborator[]>(`/api/v1/writer/documents/${documentId}/collaborators`, token);
      setCollaborators(result);
    } catch {
      setCollaborators([]);
    }
  }

  async function loadDocuments(nextStatus = statusFilter, nextSearch = search, preferredActiveId?: string) {
    const token = getAuthToken();
    if (!token) return;
    const query = new URLSearchParams();
    if (nextStatus !== "ALL") {
      query.set("status", nextStatus);
    }
    if (nextSearch.trim()) {
      query.set("q", nextSearch.trim());
    }

    const [documentsResult, summaryResult, suiteReportResult] = await Promise.all([
      authorizedRequest<WriterDocument[]>(`/api/v1/writer/documents${query.toString() ? `?${query.toString()}` : ""}`, token),
      authorizedRequest<WriterSummary>("/api/v1/writer/summary", token),
      authorizedRequest<WriterSuiteReport>("/api/v1/writer/report", token)
    ]);

    setDocuments(documentsResult);
    setSummary(summaryResult);
    setSuiteReport(suiteReportResult);
    const desiredActiveId = preferredActiveId ?? activeDocumentId;
    const nextActiveId =
      desiredActiveId && documentsResult.some((document) => document.id === desiredActiveId)
        ? desiredActiveId
        : documentsResult[0]?.id ?? "";
    setActiveDocumentId(nextActiveId);
    await loadComments(nextActiveId);
    await loadReport(nextActiveId);
    await loadChanges(nextActiveId);
    await loadCollaborators(nextActiveId);
  }

  useEffect(() => {
    void loadDocuments();
    void loadTemplates();
  }, []);

  useEffect(() => {
    void loadComments(activeDocument?.id);
    void loadReport(activeDocument?.id);
    void loadChanges(activeDocument?.id);
    void loadCollaborators(activeDocument?.id);
  }, [activeDocument?.id]);

  async function handleCreate(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setIsCreating(true);
    setError(null);
    setMessage("Creating document...");
    try {
      await authorizedRequest("/api/v1/writer/documents", token, {
        method: "POST",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          contentText: String(formData.get("contentText") ?? "").trim(),
          templateName: String(formData.get("templateName") ?? "").trim() || undefined
        })
      });
      setMessage("Document created.");
      await loadDocuments();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to create document.");
    } finally {
      setIsCreating(false);
    }
  }

  async function handleCreateFromTemplate(templateKey: string) {
    const token = getAuthToken();
    if (!token) return;
    setIsCreating(true);
    setError(null);
    setMessage("Creating document from template...");
    try {
      const created = await authorizedRequest<WriterDocument>("/api/v1/writer/documents/from-template", token, {
        method: "POST",
        body: JSON.stringify({ templateKey })
      });
      setMessage("Template document created.");
      await loadDocuments(statusFilter, search, created.id);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to create document from template.");
    } finally {
      setIsCreating(false);
    }
  }

  async function handleUpdate(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeDocument) return;
    setIsUpdating(true);
    setError(null);
    setUpdateMessage("Updating writer document...");
    try {
      await authorizedRequest(`/api/v1/writer/documents/${activeDocument.id}`, token, {
        method: "PUT",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          templateName: String(formData.get("templateName") ?? "").trim() || undefined,
          contentText: String(formData.get("contentText") ?? "").trim(),
          status: String(formData.get("status") ?? activeDocument.status)
        })
      });
      setUpdateMessage("Writer document updated.");
      await loadDocuments();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to update writer document.");
    } finally {
      setIsUpdating(false);
    }
  }

  async function handleShare(action: "rotate" | "clear") {
    const token = getAuthToken();
    if (!token || !activeDocument) return;
    setIsSharing(true);
    setError(null);
    setUpdateMessage(action === "rotate" ? "Creating share token..." : "Clearing share token...");
    try {
      await authorizedRequest(`/api/v1/writer/documents/${activeDocument.id}/share`, token, {
        method: "POST",
        body: JSON.stringify({ action })
      });
      setUpdateMessage(action === "rotate" ? "Share token updated." : "Share token cleared.");
      await loadDocuments();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to update share token.");
    } finally {
      setIsSharing(false);
    }
  }

  async function handleApplyTemplate(templateKey: string) {
    const token = getAuthToken();
    if (!token || !activeDocument) return;
    setUpdateMessage("Applying writer template...");
    try {
      await authorizedRequest(`/api/v1/writer/documents/${activeDocument.id}/template`, token, {
        method: "POST",
        body: JSON.stringify({ templateKey })
      });
      setUpdateMessage("Writer template applied.");
      await loadDocuments(statusFilter, search, activeDocument.id);
    } catch (requestError) {
      setUpdateMessage(requestError instanceof Error ? requestError.message : "Unable to apply writer template.");
    }
  }

  async function handleAddComment(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeDocument) return;

    setIsAddingComment(true);
    setError(null);
    setExportMessage("Saving comment...");

    try {
      await authorizedRequest(`/api/v1/writer/documents/${activeDocument.id}/comments`, token, {
        method: "POST",
        body: JSON.stringify({
          body: String(formData.get("body") ?? "").trim(),
          kind: String(formData.get("kind") ?? "COMMENT")
        })
      });
      setExportMessage("Comment added.");
      await loadComments(activeDocument.id);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to add comment.");
    } finally {
      setIsAddingComment(false);
    }
  }

  async function handleExport(format: "txt" | "html" | "md") {
    const token = getAuthToken();
    if (!token || !activeDocument || typeof window === "undefined") return;

    setExportMessage(`Preparing ${format.toUpperCase()} export...`);

    try {
      const response = await fetch(
        `${apiBase}/api/v1/writer/documents/${activeDocument.id}/export?format=${format}`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      if (!response.ok) {
        throw new Error("Unable to export writer document.");
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = `${activeDocument.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "writer-document"}.${format}`;
      window.document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      setExportMessage(`${format.toUpperCase()} export downloaded.`);
    } catch (requestError) {
      setExportMessage(requestError instanceof Error ? requestError.message : "Unable to export document.");
    }
  }

  async function handleSuiteExport(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token || typeof window === "undefined") return;

    setExportMessage(`Preparing writer suite ${format.toUpperCase()} export...`);

    try {
      const payload = await authorizedRequest<WriterSuiteExportResponse>(`/api/v1/writer/export?format=${format}`, token);
      downloadFile(payload.filename, payload.content, format === "json" ? "application/json" : "text/csv;charset=utf-8");
      setExportMessage(`Writer suite ${format.toUpperCase()} export downloaded.`);
    } catch (requestError) {
      setExportMessage(requestError instanceof Error ? requestError.message : "Unable to export writer suite.");
    }
  }

  async function handleDuplicate() {
    const token = getAuthToken();
    if (!token || !activeDocument) return;
    setUpdateMessage("Duplicating writer document...");
    try {
      const created = await authorizedRequest<WriterDocument>(`/api/v1/writer/documents/${activeDocument.id}/duplicate`, token, {
        method: "POST"
      });
      setUpdateMessage("Writer document duplicated.");
      await loadDocuments(statusFilter, search, created.id);
      setActiveDocumentId(created.id);
    } catch (requestError) {
      setUpdateMessage(requestError instanceof Error ? requestError.message : "Unable to duplicate writer document.");
    }
  }

  async function handleDeleteComment(commentId: string) {
    const token = getAuthToken();
    if (!token || !activeDocument) return;
    setUpdateMessage("Deleting comment...");
    try {
      await authorizedRequest(`/api/v1/writer/documents/${activeDocument.id}/comments/${commentId}`, token, {
        method: "DELETE"
      });
      setUpdateMessage("Comment deleted.");
      await loadComments(activeDocument.id);
      await loadReport(activeDocument.id);
    } catch (requestError) {
      setUpdateMessage(requestError instanceof Error ? requestError.message : "Unable to delete comment.");
    }
  }

  async function handleAddCollaborator(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeDocument) return;
    setUpdateMessage("Adding collaborator...");
    try {
      await authorizedRequest(`/api/v1/writer/documents/${activeDocument.id}/collaborators`, token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          email: String(formData.get("email") ?? "").trim(),
          role: String(formData.get("role") ?? "EDITOR")
        })
      });
      setUpdateMessage("Collaborator added.");
      await loadCollaborators(activeDocument.id);
      await loadReport(activeDocument.id);
    } catch (requestError) {
      setUpdateMessage(requestError instanceof Error ? requestError.message : "Unable to add collaborator.");
    }
  }

  async function handleUpdateCollaborator(collaboratorId: string, payload: Partial<Pick<WriterCollaborator, "role" | "status">>) {
    const token = getAuthToken();
    if (!token || !activeDocument) return;
    setUpdateMessage("Updating collaborator...");
    try {
      await authorizedRequest(`/api/v1/writer/documents/${activeDocument.id}/collaborators/${collaboratorId}`, token, {
        method: "PUT",
        body: JSON.stringify(payload)
      });
      setUpdateMessage("Collaborator updated.");
      await loadCollaborators(activeDocument.id);
    } catch (requestError) {
      setUpdateMessage(requestError instanceof Error ? requestError.message : "Unable to update collaborator.");
    }
  }

  async function handleDeleteCollaborator(collaboratorId: string) {
    const token = getAuthToken();
    if (!token || !activeDocument) return;
    setUpdateMessage("Removing collaborator...");
    try {
      await authorizedRequest(`/api/v1/writer/documents/${activeDocument.id}/collaborators/${collaboratorId}`, token, {
        method: "DELETE"
      });
      setUpdateMessage("Collaborator removed.");
      await loadCollaborators(activeDocument.id);
      await loadReport(activeDocument.id);
    } catch (requestError) {
      setUpdateMessage(requestError instanceof Error ? requestError.message : "Unable to remove collaborator.");
    }
  }

  async function handleRevertChange(changeId: string) {
    const token = getAuthToken();
    if (!token || !activeDocument) return;
    setUpdateMessage("Reverting tracked change...");
    try {
      await authorizedRequest(`/api/v1/writer/documents/${activeDocument.id}/changes/${changeId}/revert`, token, {
        method: "POST"
      });
      setUpdateMessage("Tracked change reverted.");
      await loadDocuments(statusFilter, search, activeDocument.id);
    } catch (requestError) {
      setUpdateMessage(requestError instanceof Error ? requestError.message : "Unable to revert tracked change.");
    }
  }

  async function handleDelete() {
    const token = getAuthToken();
    if (!token || !activeDocument) return;
    setUpdateMessage("Deleting writer document...");
    try {
      await authorizedRequest(`/api/v1/writer/documents/${activeDocument.id}`, token, {
        method: "DELETE"
      });
      setUpdateMessage("Writer document deleted.");
      setActiveDocumentId("");
      await loadDocuments();
    } catch (requestError) {
      setUpdateMessage(requestError instanceof Error ? requestError.message : "Unable to delete writer document.");
    }
  }

  async function handleCopyShareLink() {
    if (typeof window === "undefined" || !activeDocument?.shareToken) {
      return;
    }

    const shareUrl = `${window.location.origin}/writer/${activeDocument.shareToken}`;
    try {
      await window.navigator.clipboard.writeText(shareUrl);
      setUpdateMessage("Writer share link copied.");
    } catch {
      setUpdateMessage("Unable to copy writer share link.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Writer</div>
          <h1>Create polished business documents inside the workspace.</h1>
          <p>Writer now has a real document register, review flow, suite reporting, and export coverage for the whole workspace.</p>
          <div className="hero-actions">
            <button className="button button-primary" type="button" onClick={() => void handleSuiteExport("json")}>
              Export Suite JSON
            </button>
            <button className="button button-secondary" type="button" onClick={() => void handleSuiteExport("csv")}>
              Export Suite CSV
            </button>
            <Link className="button button-primary" href="/workspace/documents">Open Documents</Link>
            <Link className="button button-secondary" href="/workspace">Workspace</Link>
          </div>
        </div>
      </section>
      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Writer overview</h2>
          <div className="workspace-metrics">
            <div><strong>Total</strong><p>{summary?.totalDocuments ?? 0}</p></div>
            <div><strong>Drafts</strong><p>{summary?.drafts ?? 0}</p></div>
            <div><strong>Review</strong><p>{summary?.inReview ?? 0}</p></div>
            <div><strong>Published</strong><p>{summary?.published ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Shared documents</strong>
                <p>Externally shareable writer outputs</p>
              </div>
              <span>{summary?.shared ?? 0}</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Comments</strong>
                <p>Document discussion volume</p>
              </div>
              <span>{suiteReport?.totals.comments ?? 0}</span>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>Templates</strong>
                <p>Documents using starter templates</p>
              </div>
              <span>{summary?.templated ?? 0}</span>
            </div>
          </div>
        </article>
        <article className="panel auth-card">
          <div className="eyebrow">New document</div>
          <h2>Compose</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreate(fd)}>
            <label className="field"><span>Title</span><input name="title" placeholder="Service Proposal" required /></label>
            <label className="field"><span>Template</span><input name="templateName" placeholder="Proposal" /></label>
            <div className="field">
              <span>Content</span>
              <RichTextEditor
                name="contentText"
                placeholder="Write the first section of your document."
                minHeight={240}
              />
            </div>
            {message ? <p className="muted">{message}</p> : null}
            {error ? <p className="muted">{error}</p> : null}
            <button className="button button-primary" type="submit" disabled={isCreating}>{isCreating ? "Creating..." : "Create document"}</button>
          </form>
          {templates.length ? (
            <div className="workspace-list" style={{ marginTop: "1rem" }}>
              {templates.map((template) => (
                <div className="workspace-list-item" key={template.key}>
                  <div>
                    <strong>{template.name}</strong>
                    <p>{template.category} | {template.description}</p>
                  </div>
                  <button className="button button-secondary" type="button" disabled={isCreating} onClick={() => void handleCreateFromTemplate(template.key)}>
                    Use template
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </article>
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Library</div>
          <h2>Documents</h2>
          {suiteReport ? (
            <div className="workspace-metrics">
              <div><strong>Docs</strong><p>{suiteReport.totals.documents}</p></div>
              <div><strong>Shared</strong><p>{suiteReport.totals.shared}</p></div>
              <div><strong>Collaborators</strong><p>{suiteReport.totals.collaborators}</p></div>
              <div><strong>Tracked changes</strong><p>{suiteReport.totals.trackedChanges}</p></div>
              <div><strong>Comments</strong><p>{suiteReport.totals.comments}</p></div>
              <div><strong>Review notes</strong><p>{suiteReport.totals.reviewNotes}</p></div>
            </div>
          ) : null}
          <form
            className="auth-form workspace-form"
            action={(formData) => {
              const nextStatus = String(formData.get("status") ?? "ALL");
              const nextSearch = String(formData.get("search") ?? "");
              setStatusFilter(nextStatus);
              setSearch(nextSearch);
              void loadDocuments(nextStatus, nextSearch);
            }}
          >
            <label className="field">
              <span>Status</span>
              <select name="status" defaultValue={statusFilter}>
                <option value="ALL">All</option>
                {writerStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
            </label>
            <label className="field"><span>Search</span><input name="search" defaultValue={search} placeholder="Search title, content, or template" /></label>
            <button className="button button-secondary" type="submit">Refresh library</button>
          </form>
          <div className="workspace-list">
            {documents.length ? documents.map((document) => (
              <button
                key={document.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeDocument?.id === document.id ? " is-active" : ""}`}
                onClick={() => setActiveDocumentId(document.id)}
              >
                <div>
                  <strong>{document.title}</strong>
                  <p>{document.templateName ?? "Custom"} | {new Date(document.updatedAt).toLocaleString()}</p>
                </div>
                <span>{document.status}</span>
              </button>
            )) : <p className="muted">No writer documents yet.</p>}
          </div>
          {suiteReport?.recentDocuments.length ? (
            <div className="workspace-list" style={{ marginTop: "1rem" }}>
              {suiteReport.recentDocuments.map((document) => (
                <div className="workspace-list-item" key={`recent-${document.id}`}>
                  <div>
                    <strong>{document.title}</strong>
                    <p>{document.templateName ?? "Custom"} | {document.status}</p>
                  </div>
                  <span>{document.wordCount} words</span>
                </div>
              ))}
            </div>
          ) : null}
        </article>
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Editor</div>
          <h2>{activeDocument?.title ?? "Choose a document"}</h2>
          {activeDocument ? (
            <>
              <form className="auth-form workspace-form" action={(fd) => void handleUpdate(fd)}>
                <label className="field"><span>Title</span><input name="title" defaultValue={activeDocument.title} required /></label>
                <label className="field"><span>Template</span><input name="templateName" defaultValue={activeDocument.templateName ?? ""} /></label>
                <label className="field">
                  <span>Status</span>
                  <select name="status" defaultValue={activeDocument.status}>
                    {writerStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
                  </select>
                </label>
                <div className="field">
                  <span>Content</span>
                  <RichTextEditor
                    key={`${activeDocument.id}-${activeDocument.updatedAt}`}
                    name="contentText"
                    initialValue={activeDocument.contentText}
                    placeholder="Continue writing your document."
                    minHeight={280}
                  />
                </div>
                {updateMessage ? <p className="muted">{updateMessage}</p> : null}
                {error ? <p className="muted">{error}</p> : null}
                <button className="button button-primary" type="submit" disabled={isUpdating}>{isUpdating ? "Saving..." : "Save document"}</button>
              </form>
              <div className="hero-actions">
                <button className="button button-secondary" type="button" disabled={isSharing} onClick={() => void handleShare("rotate")}>{isSharing ? "Working..." : "Rotate share token"}</button>
                <button className="button button-secondary" type="button" disabled={isSharing} onClick={() => void handleShare("clear")}>{isSharing ? "Working..." : "Clear share token"}</button>
                <button className="button button-secondary" type="button" onClick={() => void handleDuplicate()}>Duplicate</button>
                <button className="button button-secondary" type="button" onClick={() => void handleDelete()}>Delete</button>
                <button className="button button-secondary" type="button" onClick={() => void handleExport("html")}>Export HTML</button>
                <button className="button button-secondary" type="button" onClick={() => void handleExport("md")}>Export MD</button>
                <button className="button button-secondary" type="button" onClick={() => void handleExport("txt")}>Export TXT</button>
                {activeDocument.shareToken ? (
                  <>
                    <button className="button button-secondary" type="button" onClick={() => void handleCopyShareLink()}>
                      Copy share link
                    </button>
                    <Link className="button button-secondary" href={`/writer/${activeDocument.shareToken}`} target="_blank">
                      Open shared view
                    </Link>
                  </>
                ) : null}
              </div>
              {templates.length ? (
                <div className="workspace-list" style={{ marginTop: "1rem" }}>
                  {templates.map((template) => (
                    <div className="workspace-list-item" key={`apply-${template.key}`}>
                      <div>
                        <strong>{template.name}</strong>
                        <p>{template.templateName} | {template.description}</p>
                      </div>
                      <button className="button button-secondary" type="button" onClick={() => void handleApplyTemplate(template.key)}>
                        Apply template
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="stack-item">
                <strong>Share token</strong>
                <p>{activeDocument.shareToken ?? "No active share token"}</p>
              </div>
              {report ? (
                <div className="panel" style={{ marginTop: "1rem" }}>
                  <div className="eyebrow">Document report</div>
                  <h3>Outline and review summary</h3>
                  <div className="workspace-metrics">
                    <div><strong>Words</strong><p>{report.totals.words}</p></div>
                    <div><strong>Headings</strong><p>{report.totals.headings}</p></div>
                    <div><strong>Collaborators</strong><p>{report.totals.collaborators}</p></div>
                    <div><strong>Tracked changes</strong><p>{report.totals.trackedChanges}</p></div>
                    <div><strong>Comments</strong><p>{report.totals.comments}</p></div>
                    <div><strong>Review notes</strong><p>{report.totals.reviewNotes}</p></div>
                  </div>
                  <div className="workspace-list" style={{ marginTop: "1rem" }}>
                    {report.outline.length ? report.outline.map((item, index) => (
                      <div className="workspace-list-item" key={`${item}-${index}`}>
                        <div>
                          <strong>Heading {index + 1}</strong>
                          <p>{item}</p>
                        </div>
                      </div>
                    )) : <p className="muted">No heading outline found yet.</p>}
                  </div>
                </div>
              ) : null}
              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Collaboration</div>
                <h3>Collaborators</h3>
                <form className="auth-form workspace-form" action={(fd) => void handleAddCollaborator(fd)}>
                  <label className="field"><span>Name</span><input name="name" placeholder="Priya Sharma" required /></label>
                  <label className="field"><span>Email</span><input name="email" type="email" placeholder="priya@company.com" required /></label>
                  <label className="field">
                    <span>Role</span>
                    <select name="role" defaultValue="EDITOR">
                      <option value="EDITOR">Editor</option>
                      <option value="REVIEWER">Reviewer</option>
                      <option value="APPROVER">Approver</option>
                    </select>
                  </label>
                  <button className="button button-secondary" type="submit">Add collaborator</button>
                </form>
                <div className="workspace-list" style={{ marginTop: "1rem" }}>
                  {collaborators.length ? collaborators.map((collaborator) => (
                    <div className="workspace-list-item" key={collaborator.id}>
                      <div>
                        <strong>{collaborator.name}</strong>
                        <p>{collaborator.email}</p>
                        <p>{collaborator.role} | {collaborator.status}</p>
                      </div>
                      <div className="build-inline-actions">
                        <button className="button button-secondary" type="button" onClick={() => void handleUpdateCollaborator(collaborator.id, { status: "ACTIVE" })}>
                          Mark active
                        </button>
                        <button className="button button-secondary" type="button" onClick={() => void handleUpdateCollaborator(collaborator.id, { status: "CHANGES_REQUESTED" })}>
                          Request changes
                        </button>
                        <button className="button button-secondary" type="button" onClick={() => void handleDeleteCollaborator(collaborator.id)}>
                          Remove
                        </button>
                      </div>
                    </div>
                  )) : <p className="muted">No collaborators assigned yet.</p>}
                </div>
              </div>
              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Tracked changes</div>
                <h3>Revision log</h3>
                <div className="workspace-list">
                  {changes.length ? changes.map((change) => (
                    <div className="workspace-list-item" key={change.id}>
                      <div>
                        <strong>{change.summary}</strong>
                        <p>{change.changedFields.join(", ")}</p>
                        <p>{change.authorName} | {new Date(change.createdAt).toLocaleString()}</p>
                      </div>
                      <button className="button button-secondary" type="button" onClick={() => void handleRevertChange(change.id)}>
                        Revert
                      </button>
                    </div>
                  )) : <p className="muted">No tracked changes yet.</p>}
                </div>
              </div>
              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Comments</div>
                <h3>Review notes</h3>
                <form className="auth-form workspace-form" action={(fd) => void handleAddComment(fd)}>
                  <label className="field">
                    <span>Note</span>
                    <textarea name="body" rows={3} placeholder="Add a review note or comment." required />
                  </label>
                  <label className="field">
                    <span>Type</span>
                    <select name="kind" defaultValue="COMMENT">
                      <option value="COMMENT">Comment</option>
                      <option value="REVIEW_NOTE">Review note</option>
                    </select>
                  </label>
                  <button className="button button-secondary" type="submit" disabled={isAddingComment}>
                    {isAddingComment ? "Saving..." : "Add comment"}
                  </button>
                </form>
                <div className="workspace-list" style={{ marginTop: "1rem" }}>
                  {comments.length ? comments.map((comment) => (
                    <div className="workspace-list-item" key={comment.id}>
                      <div>
                        <strong>{comment.kind.replace("_", " ")}</strong>
                        <p>{comment.body}</p>
                        <p>{comment.authorName} | {new Date(comment.createdAt).toLocaleString()}</p>
                      </div>
                      <div className="build-inline-actions">
                        <span>{comment.authorId.slice(0, 8)}</span>
                        <button className="button button-secondary" type="button" onClick={() => void handleDeleteComment(comment.id)}>
                          Delete
                        </button>
                      </div>
                    </div>
                  )) : <p className="muted">No comments yet.</p>}
                </div>
              </div>
              {exportMessage ? <p className="muted">{exportMessage}</p> : null}
            </>
          ) : <p className="muted">Select a writer document to edit and manage status.</p>}
        </article>
      </section>
    </SiteFrame>
  );
}
