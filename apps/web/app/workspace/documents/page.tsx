"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { RichTextEditor } from "../../../components/rich-text-editor";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type DocumentComment = {
  id: string;
  body: string;
  parentCommentId: string | null;
  authorId: string;
  authorName: string;
  authorEmail: string;
  createdAt: string;
};

type DocumentCollaborator = {
  id: string;
  name: string;
  email: string;
  role: "viewer" | "editor" | "reviewer" | "publisher";
  required: boolean;
  status: "invited" | "approved" | "changes_requested";
  updatedAt: string;
};

type DocumentWorkflow = {
  accessMode: "private" | "team" | "restricted" | "public_readonly";
  reviewMode: "open" | "approval_required";
  requireApprovalsBeforeShare: boolean;
};

type DocumentPublishing = {
  heroTitle: string | null;
  heroSubtitle: string | null;
  accentColor: string;
  ctaLabel: string;
};

type DocumentRecord = {
  id: string;
  title: string;
  parentId: string | null;
  content: Record<string, unknown> | unknown[] | null;
  contentText: string;
  excerpt: string;
  publicShareToken: string | null;
  shareUrl: string | null;
  childCount: number;
  versionCount: number;
  commentCount: number;
  lastCommentAt: string | null;
  isShared: boolean;
  collaborators: DocumentCollaborator[];
  workflow: DocumentWorkflow;
  publishing: DocumentPublishing;
  collaborationSummary: {
    accessMode: string;
    reviewMode: string;
    requiredReviewerCount: number;
    approvedReviewerCount: number;
  };
  updatedAt: string;
};

type DocumentDetail = DocumentRecord & {
  comments: DocumentComment[];
  versions: Array<{
    id: string;
    versionNumber: number;
    title: string;
    contentText: string;
    createdAt: string;
    createdBy: string;
  }>;
  children: Array<{
    id: string;
    title: string;
    updatedAt: string;
  }>;
};

type DocumentsSummary = {
  totalDocuments: number;
  sharedDocuments: number;
  totalComments: number;
  totalVersions: number;
};

type DocumentActivity = {
  id: string;
  action: string;
  payload: string | null;
  createdAt: string;
  actor: {
    id: string;
    fullName: string;
    email: string;
  } | null;
};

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

type DocumentsOpsQueue = {
  items: Array<{
    id: string;
    title: string;
    priority: "critical" | "high" | "medium";
    reasons: string[];
    recommendedAction: string;
    updatedAt: string;
    isShared: boolean;
    blockerCount: number;
    warningCount: number;
  }>;
  counts: {
    critical: number;
    high: number;
    medium: number;
  };
};

type DocumentAutomation = {
  generatedAt: string;
  totalSuggestions: number;
  suggestions: Array<{
    type: string;
    title: string;
    detail: string;
    action: string;
    priority: "critical" | "high" | "medium";
  }>;
};

const searchScopes = [
  { value: "all", label: "All content" },
  { value: "title", label: "Titles only" },
  { value: "content", label: "Document body" },
  { value: "comments", label: "Comments" }
];

const sortOptions = [
  { value: "recent", label: "Recently updated" },
  { value: "alpha", label: "A to Z" },
  { value: "shared", label: "Shared first" }
];

function resolveShareUrl(token: string | null) {
  return token ? `/documents/share/${token}` : null;
}

function toAbsoluteUrl(path: string) {
  if (typeof window === "undefined") {
    return path;
  }

  return new URL(path, window.location.origin).toString();
}

function formatCommentThread(comment: DocumentComment) {
  return comment.parentCommentId ? `Reply to ${comment.parentCommentId}` : "Top-level comment";
}

export default function WorkspaceDocumentsPage() {
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [summary, setSummary] = useState<DocumentsSummary | null>(null);
  const [activeDocumentId, setActiveDocumentId] = useState("");
  const [activeDocument, setActiveDocument] = useState<DocumentDetail | null>(null);
  const [filters, setFilters] = useState({
    search: "",
    scope: "all",
    sort: "recent",
    sharedOnly: "all"
  });
  const [documentMessage, setDocumentMessage] = useState<string | null>(null);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const [commentMessage, setCommentMessage] = useState<string | null>(null);
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const [collaborationMessage, setCollaborationMessage] = useState<string | null>(null);
  const [activity, setActivity] = useState<DocumentActivity[]>([]);
  const [readiness, setReadiness] = useState<DocumentReadiness | null>(null);
  const [opsQueue, setOpsQueue] = useState<DocumentsOpsQueue | null>(null);
  const [automation, setAutomation] = useState<DocumentAutomation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const selectedDocument = useMemo(
    () => documents.find((document) => document.id === activeDocumentId) ?? documents[0] ?? null,
    [activeDocumentId, documents]
  );

  function buildQuery(nextFilters = filters) {
    const params = new URLSearchParams();

    if (nextFilters.search) {
      params.set("q", nextFilters.search);
    }

    if (nextFilters.scope) {
      params.set("scope", nextFilters.scope);
    }

    if (nextFilters.sort) {
      params.set("sort", nextFilters.sort);
    }

    if (nextFilters.sharedOnly === "shared") {
      params.set("sharedOnly", "true");
    }

    const query = params.toString();
    return query ? `?${query}` : "";
  }

  async function loadDocumentDetail(documentId: string) {
    const token = getAuthToken();

    if (!token || !documentId) {
      setActiveDocument(null);
      setAutomation(null);
      return;
    }

    try {
      const [detail, activityResult, readinessResult, automationResult] = await Promise.all([
        authorizedRequest<DocumentDetail>(`/api/v1/documents/${documentId}`, token),
        authorizedRequest<DocumentActivity[]>(`/api/v1/documents/${documentId}/activity`, token),
        authorizedRequest<DocumentReadiness>(`/api/v1/documents/${documentId}/readiness`, token),
        authorizedRequest<DocumentAutomation>(`/api/v1/documents/${documentId}/automation`, token)
      ]);
      const normalized: DocumentDetail = {
        ...detail,
        shareUrl: resolveShareUrl(detail.publicShareToken)
      };
      setActiveDocument(normalized);
      setActivity(activityResult);
      setReadiness(readinessResult);
      setAutomation(automationResult);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load document detail.");
    }
  }

  async function loadDocuments(nextFilters = filters, preferredActiveId?: string) {
    const token = getAuthToken();

    if (!token) {
      setError("Sign in first to open StepUp Documents.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [result, summaryResult, opsQueueResult] = await Promise.all([
        authorizedRequest<DocumentRecord[]>(`/api/v1/documents${buildQuery(nextFilters)}`, token),
        authorizedRequest<DocumentsSummary>("/api/v1/documents/summary", token),
        authorizedRequest<DocumentsOpsQueue>("/api/v1/documents/ops-queue", token)
      ]);
      setDocuments(result);
      setSummary(summaryResult);
      setOpsQueue(opsQueueResult);

      const desiredActiveId = preferredActiveId ?? activeDocumentId;
      const nextActiveId = desiredActiveId && result.some((document) => document.id === desiredActiveId)
        ? desiredActiveId
        : result[0]?.id ?? "";

      if (nextActiveId !== activeDocumentId) {
        setActiveDocumentId(nextActiveId);
      }

      if (nextActiveId) {
        await loadDocumentDetail(nextActiveId);
      } else {
        setActiveDocument(null);
        setReadiness(null);
        setAutomation(null);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load StepUp Documents.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadDocuments();
  }, []);

  async function handleCreateDocument(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setDocumentMessage("Sign in again to create documents.");
      return;
    }

    setDocumentMessage("Creating document...");

    const contentText = String(formData.get("contentText") ?? "").trim();

    try {
      await authorizedRequest("/api/v1/documents", token, {
        method: "POST",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          parentId: String(formData.get("parentId") ?? "").trim() || undefined,
          contentText,
          content: { type: "doc", text: contentText, comments: [] },
          publicShareToken: String(formData.get("publicShareToken") ?? "").trim() || undefined
        })
      });

      setDocumentMessage("Document created.");
      await loadDocuments();
    } catch (requestError) {
      setDocumentMessage(requestError instanceof Error ? requestError.message : "Unable to create document.");
    }
  }

  async function handleUpdateDocument(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeDocument) {
      setUpdateMessage("Choose a document first.");
      return;
    }

    setUpdateMessage("Saving document and creating a version snapshot...");

    const contentText = String(formData.get("contentText") ?? "").trim();

    try {
      await authorizedRequest(`/api/v1/documents/${activeDocument.id}`, token, {
        method: "PUT",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          parentId: String(formData.get("parentId") ?? "").trim() || null,
          contentText,
          content: { type: "doc", text: contentText },
          publicShareToken: String(formData.get("publicShareToken") ?? "").trim() || null
        })
      });

      setUpdateMessage("Document updated.");
      await loadDocuments();
    } catch (requestError) {
      setUpdateMessage(requestError instanceof Error ? requestError.message : "Unable to update document.");
    }
  }

  async function handleCreateComment(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeDocument) {
      setCommentMessage("Choose a document first.");
      return;
    }

    setCommentMessage("Adding comment...");

    try {
      await authorizedRequest(`/api/v1/documents/${activeDocument.id}/comments`, token, {
        method: "POST",
        body: JSON.stringify({
          body: String(formData.get("body") ?? "").trim(),
          parentCommentId: String(formData.get("parentCommentId") ?? "").trim() || undefined
        })
      });

      setCommentMessage("Comment added.");
      await loadDocuments();
    } catch (requestError) {
      setCommentMessage(requestError instanceof Error ? requestError.message : "Unable to create comment.");
    }
  }

  async function handleShareAction(action: "rotate" | "clear") {
    const token = getAuthToken();

    if (!token || !activeDocument) {
      setShareMessage("Choose a document first.");
      return;
    }

    setShareMessage(action === "rotate" ? "Rotating share token..." : "Clearing share token...");

    try {
      await authorizedRequest(`/api/v1/documents/${activeDocument.id}/share`, token, {
        method: "POST",
        body: JSON.stringify({ action })
      });

      setShareMessage(action === "rotate" ? "Share token rotated." : "Share token cleared.");
      await loadDocuments();
    } catch (requestError) {
      setShareMessage(requestError instanceof Error ? requestError.message : "Unable to update share token.");
    }
  }

  async function handleRestoreVersion(versionId: string) {
    const token = getAuthToken();

    if (!token || !activeDocument) {
      setShareMessage("Choose a document first.");
      return;
    }

    setShareMessage("Restoring document version...");

    try {
      await authorizedRequest(`/api/v1/documents/${activeDocument.id}/restore-version`, token, {
        method: "POST",
        body: JSON.stringify({ versionId })
      });

      setShareMessage("Document version restored.");
      await loadDocuments();
    } catch (requestError) {
      setShareMessage(requestError instanceof Error ? requestError.message : "Unable to restore document version.");
    }
  }

  async function handleDuplicateDocument() {
    const token = getAuthToken();

    if (!token || !activeDocument) {
      setShareMessage("Choose a document first.");
      return;
    }

    setShareMessage(`Duplicating ${activeDocument.title}...`);

    try {
      const created = await authorizedRequest<DocumentDetail>(`/api/v1/documents/${activeDocument.id}/duplicate`, token, {
        method: "POST"
      });

      setShareMessage("Document duplicated.");
      setActiveDocumentId(created.id);
      await loadDocuments(filters, created.id);
    } catch (requestError) {
      setShareMessage(requestError instanceof Error ? requestError.message : "Unable to duplicate document.");
    }
  }

  async function handleDeleteDocument() {
    const token = getAuthToken();

    if (!token || !activeDocument) {
      setShareMessage("Choose a document first.");
      return;
    }

    setShareMessage(`Deleting ${activeDocument.title}...`);

    try {
      await authorizedRequest(`/api/v1/documents/${activeDocument.id}`, token, {
        method: "DELETE"
      });

      setShareMessage(`${activeDocument.title} deleted.`);
      setActiveDocumentId("");
      await loadDocuments();
    } catch (requestError) {
      setShareMessage(requestError instanceof Error ? requestError.message : "Unable to delete document.");
    }
  }

  async function handleDeleteComment(commentId: string) {
    const token = getAuthToken();

    if (!token || !activeDocument) {
      setCommentMessage("Choose a document first.");
      return;
    }

    setCommentMessage("Deleting comment...");

    try {
      await authorizedRequest(`/api/v1/documents/${activeDocument.id}/comments/${commentId}`, token, {
        method: "DELETE"
      });

      setCommentMessage("Comment deleted.");
      await loadDocuments();
    } catch (requestError) {
      setCommentMessage(requestError instanceof Error ? requestError.message : "Unable to delete document comment.");
    }
  }

  async function handleSaveCollaboration(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeDocument) {
      setCollaborationMessage("Choose a document first.");
      return;
    }

    setCollaborationMessage("Saving collaboration workflow...");

    try {
      await authorizedRequest(`/api/v1/documents/${activeDocument.id}/collaboration`, token, {
        method: "PUT",
        body: JSON.stringify({
          collaborators: activeDocument.collaborators,
          workflow: {
            accessMode: String(formData.get("accessMode") ?? "team"),
            reviewMode: String(formData.get("reviewMode") ?? "open"),
            requireApprovalsBeforeShare: formData.get("requireApprovalsBeforeShare") === "on"
          },
          publishing: {
            heroTitle: String(formData.get("heroTitle") ?? "").trim() || null,
            heroSubtitle: String(formData.get("heroSubtitle") ?? "").trim() || null,
            accentColor: String(formData.get("accentColor") ?? "#9a3412"),
            ctaLabel: String(formData.get("ctaLabel") ?? "Open StepUp").trim() || "Open StepUp"
          }
        })
      });

      setCollaborationMessage("Collaboration workflow updated.");
      await loadDocuments(filters, activeDocument.id);
    } catch (requestError) {
      setCollaborationMessage(
        requestError instanceof Error ? requestError.message : "Unable to update collaboration workflow."
      );
    }
  }

  async function handleAddCollaborator(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeDocument) {
      setCollaborationMessage("Choose a document first.");
      return;
    }

    setCollaborationMessage("Adding collaborator...");

    try {
      await authorizedRequest(`/api/v1/documents/${activeDocument.id}/collaboration`, token, {
        method: "PUT",
        body: JSON.stringify({
          collaborators: [
            ...activeDocument.collaborators,
            {
              name: String(formData.get("name") ?? "").trim(),
              email: String(formData.get("email") ?? "").trim(),
              role: String(formData.get("role") ?? "viewer"),
              required: formData.get("required") === "on",
              status: "invited"
            }
          ],
          workflow: activeDocument.workflow,
          publishing: activeDocument.publishing
        })
      });

      setCollaborationMessage("Collaborator added.");
      await loadDocuments(filters, activeDocument.id);
    } catch (requestError) {
      setCollaborationMessage(requestError instanceof Error ? requestError.message : "Unable to add collaborator.");
    }
  }

  async function handleRemoveCollaborator(collaboratorId: string) {
    const token = getAuthToken();

    if (!token || !activeDocument) {
      setCollaborationMessage("Choose a document first.");
      return;
    }

    setCollaborationMessage("Removing collaborator...");

    try {
      await authorizedRequest(`/api/v1/documents/${activeDocument.id}/collaboration`, token, {
        method: "PUT",
        body: JSON.stringify({
          collaborators: activeDocument.collaborators.filter((item) => item.id !== collaboratorId),
          workflow: activeDocument.workflow,
          publishing: activeDocument.publishing
        })
      });

      setCollaborationMessage("Collaborator removed.");
      await loadDocuments(filters, activeDocument.id);
    } catch (requestError) {
      setCollaborationMessage(
        requestError instanceof Error ? requestError.message : "Unable to remove collaborator."
      );
    }
  }

  async function handleCollaboratorStatus(
    collaboratorId: string,
    status: "invited" | "approved" | "changes_requested"
  ) {
    const token = getAuthToken();

    if (!token || !activeDocument) {
      setCollaborationMessage("Choose a document first.");
      return;
    }

    setCollaborationMessage("Updating collaborator status...");

    try {
      await authorizedRequest(
        `/api/v1/documents/${activeDocument.id}/collaborators/${collaboratorId}/status`,
        token,
        {
          method: "POST",
          body: JSON.stringify({ status })
        }
      );

      setCollaborationMessage("Collaborator status updated.");
      await loadDocuments(filters, activeDocument.id);
    } catch (requestError) {
      setCollaborationMessage(
        requestError instanceof Error ? requestError.message : "Unable to update collaborator status."
      );
    }
  }

  async function copyShareLink() {
    if (!activeDocument?.shareUrl) {
      setShareMessage("Generate a share link first.");
      return;
    }

    try {
      await navigator.clipboard.writeText(toAbsoluteUrl(activeDocument.shareUrl));
      setShareMessage("Share link copied.");
    } catch {
      setShareMessage("Unable to copy share link.");
    }
  }

  async function handleExport(format: "html" | "txt" | "md" | "json") {
    const token = getAuthToken();

    if (!token || !activeDocument) {
      setShareMessage("Choose a document first.");
      return;
    }

    setShareMessage(`Exporting ${format.toUpperCase()}...`);

    try {
      const response = await fetch(`/api/v1/documents/${activeDocument.id}/export?format=${format}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.message ?? `Unable to export ${format}.`);
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${activeDocument.title}.${format}`;
      anchor.click();
      window.URL.revokeObjectURL(url);
      setShareMessage(`${format.toUpperCase()} export downloaded.`);
    } catch (requestError) {
      setShareMessage(requestError instanceof Error ? requestError.message : "Unable to export document.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Documents</div>
          <h1>Tenant-scoped docs with threaded comments, scoped search, and share links.</h1>
          <p>
            The document slice now does more than store text. You can search titles, bodies, or comments, add real
            threaded notes, and rotate a public share token when a document needs to go wider.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">
              Workspace
            </Link>
            <Link className="button button-secondary" href="/workspace/tables">
              Open StepUp Tables
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Create</div>
          <h2>New document</h2>
          <form className="auth-form workspace-form" action={(formData) => void handleCreateDocument(formData)}>
            <label className="field">
              <span>Title</span>
              <input name="title" placeholder="Launch brief" required />
            </label>
            <label className="field">
              <span>Parent document</span>
              <select name="parentId" defaultValue="">
                <option value="">Top level</option>
                {documents.map((document) => (
                  <option key={document.id} value={document.id}>
                    {document.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Share token</span>
              <input name="publicShareToken" placeholder="launch-brief-public" />
            </label>
            <div className="field">
              <span>Content</span>
              <RichTextEditor
                name="contentText"
                placeholder="Write the foundation document content here."
                minHeight={240}
              />
            </div>
            {documentMessage ? <p className="muted">{documentMessage}</p> : null}
            <button className="button button-secondary" type="submit">
              Create document
            </button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Library metrics</h2>
          <div className="workspace-metrics">
            <div><strong>Docs</strong><p>{summary?.totalDocuments ?? 0}</p></div>
            <div><strong>Shared</strong><p>{summary?.sharedDocuments ?? 0}</p></div>
            <div><strong>Comments</strong><p>{summary?.totalComments ?? 0}</p></div>
            <div><strong>Versions</strong><p>{summary?.totalVersions ?? 0}</p></div>
            <div><strong>Critical ops</strong><p>{opsQueue?.counts.critical ?? 0}</p></div>
            <div><strong>High ops</strong><p>{opsQueue?.counts.high ?? 0}</p></div>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Library</div>
          <h2>Documents</h2>
          <form
            className="auth-form workspace-form"
            action={(formData) => {
              const nextFilters = {
                search: String(formData.get("q") ?? "").trim(),
                scope: String(formData.get("scope") ?? "all"),
                sort: String(formData.get("sort") ?? "recent"),
                sharedOnly: String(formData.get("sharedOnly") ?? "all")
              };

              setFilters(nextFilters);
              void loadDocuments(nextFilters);
            }}
          >
            <label className="field">
              <span>Search</span>
              <input name="q" defaultValue={filters.search} placeholder="Search title, body, or comments" />
            </label>
            <label className="field">
              <span>Scope</span>
              <select name="scope" defaultValue={filters.scope}>
                {searchScopes.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Sort</span>
              <select name="sort" defaultValue={filters.sort}>
                {sortOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Sharing</span>
              <select name="sharedOnly" defaultValue={filters.sharedOnly}>
                <option value="all">All documents</option>
                <option value="shared">Shared only</option>
              </select>
            </label>
            <button className="button button-secondary" type="submit">
              Search
            </button>
          </form>
          <div className="workspace-list">
            {documents.length ? (
              documents.map((document) => (
                <button
                  key={document.id}
                  type="button"
                  className={`workspace-list-item workspace-list-button${selectedDocument?.id === document.id ? " is-active" : ""}`}
                  onClick={() => {
                    setActiveDocumentId(document.id);
                    void loadDocumentDetail(document.id);
                  }}
                >
                  <div>
                    <strong>{document.title}</strong>
                    <p>{document.excerpt || "No content preview yet."}</p>
                    <p>
                      {document.commentCount} comments | v{document.versionCount}
                    </p>
                  </div>
                  <span>{document.isShared ? "Shared" : "Private"}</span>
                </button>
              ))
            ) : (
              <p className="muted">{loading ? "Loading documents..." : "No documents match the current filters."}</p>
            )}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Editor</div>
          <h2>{activeDocument?.title ?? "Choose a document"}</h2>
          {activeDocument ? (
            <>
              <div className="workspace-metrics">
                <div>
                  <strong>Children</strong>
                  <p>{activeDocument.childCount}</p>
                </div>
                <div>
                  <strong>Versions</strong>
                  <p>{activeDocument.versionCount}</p>
                </div>
                <div>
                  <strong>Comments</strong>
                  <p>{activeDocument.commentCount}</p>
                </div>
                <div>
                  <strong>Share</strong>
                  <p>{activeDocument.isShared ? "Enabled" : "Private"}</p>
                </div>
                <div>
                  <strong>Access</strong>
                  <p>{activeDocument.workflow.accessMode}</p>
                </div>
                <div>
                  <strong>Approvals</strong>
                  <p>
                    {activeDocument.collaborationSummary.approvedReviewerCount}/
                    {activeDocument.collaborationSummary.requiredReviewerCount}
                  </p>
                </div>
                <div>
                  <strong>Words</strong>
                  <p>{readiness?.document.wordCount ?? 0}</p>
                </div>
                <div>
                  <strong>Unresolved comments</strong>
                  <p>{readiness?.document.unresolvedCommentCount ?? 0}</p>
                </div>
              </div>

              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Readiness</div>
                <h3>{readiness?.isReady ? "Document ready" : "Document needs attention"}</h3>
                <p>
                  Recommended action: <strong>{readiness?.recommendedAction ?? "monitor"}</strong>
                </p>
                <div className="workspace-metrics">
                  <div>
                    <strong>Days stale</strong>
                    <p>{readiness?.document.daysSinceUpdate ?? 0}</p>
                  </div>
                  <div>
                    <strong>Last version</strong>
                    <p>{readiness?.document.lastVersionAt ? new Date(readiness.document.lastVersionAt).toLocaleDateString() : "None"}</p>
                  </div>
                  <div>
                    <strong>Last comment</strong>
                    <p>{readiness?.document.lastCommentAt ? new Date(readiness.document.lastCommentAt).toLocaleDateString() : "None"}</p>
                  </div>
                </div>
                {readiness?.blockers.length ? (
                  <div className="stack-list">
                    {readiness.blockers.map((item) => (
                      <div className="stack-item" key={item}>
                        <strong>Blocker</strong>
                        <p>{item}</p>
                      </div>
                    ))}
                  </div>
                ) : null}
                {readiness?.warnings.length ? (
                  <div className="stack-list">
                    {readiness.warnings.map((item) => (
                      <div className="stack-item" key={item}>
                        <strong>Warning</strong>
                        <p>{item}</p>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              <form key={activeDocument.id} className="auth-form workspace-form" action={(formData) => void handleUpdateDocument(formData)}>
                <label className="field">
                  <span>Title</span>
                  <input name="title" defaultValue={activeDocument.title} required />
                </label>
                <label className="field">
                  <span>Parent document</span>
                  <select name="parentId" defaultValue={activeDocument.parentId ?? ""}>
                    <option value="">Top level</option>
                    {documents
                      .filter((document) => document.id !== activeDocument.id)
                      .map((document) => (
                        <option key={document.id} value={document.id}>
                          {document.title}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="field">
                  <span>Share token</span>
                  <input name="publicShareToken" defaultValue={activeDocument.publicShareToken ?? ""} />
                </label>
                <div className="field">
                  <span>Content</span>
                  <RichTextEditor
                    name="contentText"
                    initialValue={activeDocument.contentText}
                    placeholder="Continue editing this document."
                    minHeight={280}
                  />
                </div>
                {updateMessage ? <p className="muted">{updateMessage}</p> : null}
                <button className="button button-primary" type="submit">
                  Save new version
                </button>
              </form>

              <div className="stack-list">
                <div className="stack-item">
                  <strong>Share link</strong>
                  <p>{activeDocument.shareUrl ? toAbsoluteUrl(activeDocument.shareUrl) : "No public link yet."}</p>
                </div>
              </div>

              <div className="hero-actions">
                <button className="button button-secondary" type="button" onClick={() => void handleShareAction("rotate")}>
                  Rotate share token
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleShareAction("clear")}>
                  Clear share token
                </button>
                <button className="button button-secondary" type="button" onClick={() => void copyShareLink()}>
                  Copy share link
                </button>
                {activeDocument.shareUrl ? (
                  <Link className="button button-secondary" href={activeDocument.shareUrl} target="_blank">
                    Open shared view
                  </Link>
                ) : null}
                <button className="button button-secondary" type="button" onClick={() => void handleExport("html")}>
                  Export HTML
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleExport("md")}>
                  Export MD
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleExport("txt")}>
                  Export TXT
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleDuplicateDocument()}>
                  Duplicate document
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleDeleteDocument()}>
                  Delete document
                </button>
              </div>
              {shareMessage ? <p className="muted">{shareMessage}</p> : null}

              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Workflow</div>
                <h3>Publishing and permissions</h3>
                <form className="auth-form workspace-form" action={(formData) => void handleSaveCollaboration(formData)}>
                  <label className="field">
                    <span>Access mode</span>
                    <select name="accessMode" defaultValue={activeDocument.workflow.accessMode}>
                      <option value="private">Private</option>
                      <option value="team">Team</option>
                      <option value="restricted">Restricted</option>
                      <option value="public_readonly">Public read-only</option>
                    </select>
                  </label>
                  <label className="field">
                    <span>Review mode</span>
                    <select name="reviewMode" defaultValue={activeDocument.workflow.reviewMode}>
                      <option value="open">Open review</option>
                      <option value="approval_required">Approval required</option>
                    </select>
                  </label>
                  <label className="field">
                    <span>Public hero title</span>
                    <input name="heroTitle" defaultValue={activeDocument.publishing.heroTitle ?? ""} />
                  </label>
                  <label className="field">
                    <span>Public subtitle</span>
                    <input name="heroSubtitle" defaultValue={activeDocument.publishing.heroSubtitle ?? ""} />
                  </label>
                  <label className="field">
                    <span>Accent color</span>
                    <input name="accentColor" defaultValue={activeDocument.publishing.accentColor} />
                  </label>
                  <label className="field">
                    <span>CTA label</span>
                    <input name="ctaLabel" defaultValue={activeDocument.publishing.ctaLabel} />
                  </label>
                  <label className="field" style={{ alignItems: "center", gap: "0.75rem", flexDirection: "row" }}>
                    <input
                      type="checkbox"
                      name="requireApprovalsBeforeShare"
                      defaultChecked={activeDocument.workflow.requireApprovalsBeforeShare}
                    />
                    <span>Require approvals before public sharing</span>
                  </label>
                  {collaborationMessage ? <p className="muted">{collaborationMessage}</p> : null}
                  <button className="button button-secondary" type="submit">
                    Save workflow
                  </button>
                </form>

                <div className="workspace-list" style={{ marginTop: "1rem" }}>
                  {activeDocument.collaborators.length ? (
                    activeDocument.collaborators.map((collaborator) => (
                      <div className="workspace-list-item" key={collaborator.id}>
                        <div>
                          <strong>
                            {collaborator.name} | {collaborator.role}
                          </strong>
                          <p>
                            {collaborator.email} | {collaborator.required ? "Required reviewer" : "Optional"}
                          </p>
                          <p>Status: {collaborator.status}</p>
                        </div>
                        <div className="build-inline-actions">
                          <button
                            className="button button-secondary"
                            type="button"
                            onClick={() => void handleCollaboratorStatus(collaborator.id, "approved")}
                          >
                            Approve
                          </button>
                          <button
                            className="button button-secondary"
                            type="button"
                            onClick={() => void handleCollaboratorStatus(collaborator.id, "changes_requested")}
                          >
                            Request changes
                          </button>
                          <button
                            className="button button-secondary"
                            type="button"
                            onClick={() => void handleRemoveCollaborator(collaborator.id)}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="muted">No collaborators yet.</p>
                  )}
                </div>

                <form className="auth-form workspace-form" action={(formData) => void handleAddCollaborator(formData)}>
                  <label className="field">
                    <span>Name</span>
                    <input name="name" placeholder="Asha Singh" required />
                  </label>
                  <label className="field">
                    <span>Email</span>
                    <input name="email" placeholder="asha@example.com" required />
                  </label>
                  <label className="field">
                    <span>Role</span>
                    <select name="role" defaultValue="reviewer">
                      <option value="viewer">Viewer</option>
                      <option value="editor">Editor</option>
                      <option value="reviewer">Reviewer</option>
                      <option value="publisher">Publisher</option>
                    </select>
                  </label>
                  <label className="field" style={{ alignItems: "center", gap: "0.75rem", flexDirection: "row" }}>
                    <input type="checkbox" name="required" defaultChecked />
                    <span>Required for sign-off</span>
                  </label>
                  <button className="button button-secondary" type="submit">
                    Add collaborator
                  </button>
                </form>
              </div>

              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Automation</div>
                <h3>Document suggestions</h3>
                <div className="workspace-list">
                  {automation?.suggestions.length ? (
                    automation.suggestions.map((item) => (
                      <div className="workspace-list-item" key={`${item.type}-${item.action}`}>
                        <div>
                          <strong>
                            {item.title} | {item.priority}
                          </strong>
                          <p>{item.detail}</p>
                          <p>Action: {item.action}</p>
                        </div>
                        <span>{item.type}</span>
                      </div>
                    ))
                  ) : (
                    <p className="muted">No automation suggestions right now.</p>
                  )}
                </div>
              </div>

              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Comments</div>
                <h3>Discussion</h3>
                <form className="auth-form workspace-form" action={(formData) => void handleCreateComment(formData)}>
                  <label className="field">
                    <span>Reply to</span>
                    <select name="parentCommentId" defaultValue="">
                      <option value="">Top-level comment</option>
                      {activeDocument.comments.map((comment) => (
                        <option key={comment.id} value={comment.id}>
                          {comment.authorName}: {comment.body.slice(0, 48)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>Comment</span>
                    <textarea name="body" rows={4} placeholder="Add a comment or review note." required />
                  </label>
                  {commentMessage ? <p className="muted">{commentMessage}</p> : null}
                  <button className="button button-secondary" type="submit">
                    Add comment
                  </button>
                </form>

                <div className="workspace-list">
                  {activeDocument.comments.length ? (
                    activeDocument.comments.map((comment) => (
                    <div className="workspace-list-item" key={comment.id}>
                      <div>
                        <strong>{comment.authorName}</strong>
                        <p>{comment.body}</p>
                        <p>{formatCommentThread(comment)} | {new Date(comment.createdAt).toLocaleString()}</p>
                      </div>
                        <div className="build-inline-actions">
                          <span>{comment.authorEmail}</span>
                          <button className="button button-secondary" type="button" onClick={() => void handleDeleteComment(comment.id)}>
                            Delete
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="muted">No comments yet.</p>
                  )}
                </div>
              </div>

              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">History</div>
                <h3>Recent versions</h3>
                <div className="workspace-list">
                  {activeDocument.versions.length ? (
                  activeDocument.versions.map((version) => (
                    <div className="workspace-list-item" key={version.id}>
                      <div>
                        <strong>Version {version.versionNumber}</strong>
                        <p>{version.title}</p>
                      </div>
                      <div className="build-inline-actions">
                        <span>{new Date(version.createdAt).toLocaleString()}</span>
                        <button className="button button-secondary" type="button" onClick={() => void handleRestoreVersion(version.id)}>
                          Restore
                        </button>
                      </div>
                    </div>
                  ))
                  ) : (
                    <p className="muted">No versions loaded yet.</p>
                  )}
                </div>
              </div>

              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Activity</div>
                <h3>Document timeline</h3>
                <div className="workspace-list">
                  {activity.length ? (
                    activity.map((item) => (
                      <div className="workspace-list-item" key={item.id}>
                        <div>
                          <strong>{item.action}</strong>
                          <p>{item.actor?.fullName ?? "System"} | {item.actor?.email ?? "system"}</p>
                          <p>{item.payload ?? "No payload recorded."}</p>
                        </div>
                        <span>{new Date(item.createdAt).toLocaleString()}</span>
                      </div>
                    ))
                  ) : (
                    <p className="muted">No activity recorded yet.</p>
                  )}
                </div>
              </div>

              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Ops queue</div>
                <h3>Documents needing attention</h3>
                <div className="workspace-list">
                  {opsQueue?.items.length ? (
                    opsQueue.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`workspace-list-item workspace-list-button${activeDocument.id === item.id ? " is-active" : ""}`}
                        onClick={() => {
                          setActiveDocumentId(item.id);
                          void loadDocumentDetail(item.id);
                        }}
                      >
                        <div>
                          <strong>{item.title}</strong>
                          <p>{item.reasons.join(" | ")}</p>
                          <p>
                            {item.blockerCount} blockers | {item.warningCount} warnings | {item.recommendedAction}
                          </p>
                        </div>
                        <span>{item.priority}</span>
                      </button>
                    ))
                  ) : (
                    <p className="muted">No document ops items right now.</p>
                  )}
                </div>
              </div>
            </>
          ) : null}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
