"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../../components/site-frame";
import { apiBase } from "../../../../lib/auth/api";

type SharedReport = {
  id: string;
  status: string;
  accessScope?: string;
  outputFormat: string;
  storageUrl: string;
  generatedSummary: string | null;
  createdAt: string;
  completedAt: string | null;
  sharedAt: string | null;
  publicShareExpiresAt: string | null;
  shareRevokedAt?: string | null;
  shareAccessCount: number;
  latestShareAccessAt: string | null;
  recentShareAccesses: Array<{
    accessedAt: string;
    ipAddress?: string | null;
    userAgent?: string | null;
  }>;
  report: {
    id: string;
    name: string;
    category: string;
  };
};

type SharedDownload = {
  downloadUrl: string;
};

export default function PublicSharedReportPage({
  params
}: {
  params: Promise<{ shareToken: string }>;
}) {
  const [reportRun, setReportRun] = useState<SharedReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shareToken, setShareToken] = useState("");
  const [requiresCode, setRequiresCode] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);

  async function loadSharedRun(token: string, code?: string, email?: string) {
    const response = await fetch(
      code
        ? `${apiBase}/api/v1/reports/public/${token}/verify`
        : `${apiBase}/api/v1/reports/public/${token}`,
      code
        ? {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ accessCode: code, recipientEmail: email })
          }
        : undefined
    );
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(body.message ?? "Unable to load shared report.");
    }
    return body as SharedReport;
  }

  async function loadDownloadUrl(token: string, code?: string, email?: string) {
    const response = await fetch(`${apiBase}/api/v1/reports/public/${token}/download`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(code ? { accessCode: code, recipientEmail: email } : {})
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error((body as { message?: string }).message ?? "Unable to prepare shared report download.");
    }
    return (body as SharedDownload).downloadUrl;
  }

  useEffect(() => {
    const load = async () => {
      try {
        const resolved = await params;
        setShareToken(resolved.shareToken);
        const body = await loadSharedRun(resolved.shareToken);
        setRequiresCode(false);
        setReportRun(body);
        if (body.accessScope === "RUN") {
          const nextDownloadUrl = await loadDownloadUrl(resolved.shareToken);
          setDownloadUrl(nextDownloadUrl);
        }
      } catch (requestError) {
        const message = requestError instanceof Error ? requestError.message : "Unable to load shared report.";
        setRequiresCode(
          message === "Shared report verification required." ||
          message === "Invalid shared report verification code." ||
          message === "Shared report recipient email required." ||
          message === "Shared report recipient email does not match."
        );
        setError(message);
      }
    };

    void load();
  }, [params]);

  async function handleVerifyAccessCode() {
    if (!shareToken || !accessCode.trim() || !recipientEmail.trim()) {
      setError("Enter the recipient email and access code from your report email.");
      return;
    }

    try {
      const body = await loadSharedRun(shareToken, accessCode.trim(), recipientEmail.trim());
      setReportRun(body);
      setRequiresCode(false);
      setError(null);
      const nextDownloadUrl = await loadDownloadUrl(shareToken, accessCode.trim(), recipientEmail.trim());
      setDownloadUrl(nextDownloadUrl);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to verify shared report.");
      setRequiresCode(true);
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Reports</div>
          <h1>{reportRun?.report.name ?? "Shared report export"}</h1>
          <p>
            {reportRun
              ? reportRun.accessScope === "RECIPIENT"
                ? `This recipient-scoped ${reportRun.outputFormat} export was delivered from ${reportRun.report.category}.`
                : `This shared ${reportRun.outputFormat} export was published from ${reportRun.report.category}.`
              : "Loading shared report details."}
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/">
              StepUp home
            </Link>
            <Link className="button button-secondary" href="/workspace/reports">
              Open workspace reports
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Shared export</div>
          <h2>{reportRun ? `${reportRun.report.name} | ${reportRun.outputFormat}` : "Loading..."}</h2>
          {!reportRun && !error && shareToken ? <p className="muted">Opening shared report {shareToken}...</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
          {!reportRun && requiresCode ? (
            <div className="workspace-list">
              <div className="workspace-list-item">
                <div>
                  <strong>Recipient verification required</strong>
                  <p>Enter the recipient email and access code from your report delivery email to open this shared export.</p>
                </div>
              </div>
              <label className="field">
                <span>Recipient email</span>
                <input value={recipientEmail} onChange={(event) => setRecipientEmail(event.target.value)} placeholder="you@example.com" />
              </label>
              <label className="field">
                <span>Access code</span>
                <input value={accessCode} onChange={(event) => setAccessCode(event.target.value)} placeholder="6-digit code" />
              </label>
              <button className="button button-primary" type="button" onClick={() => void handleVerifyAccessCode()}>
                Verify recipient access
              </button>
            </div>
          ) : null}
          {reportRun ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Status</strong><p>{reportRun.status}</p></div>
                <div><strong>Category</strong><p>{reportRun.report.category}</p></div>
                <div><strong>Access</strong><p>{reportRun.accessScope === "RECIPIENT" ? "Recipient delivery link" : "Public run link"}</p></div>
                <div><strong>Created</strong><p>{new Date(reportRun.createdAt).toLocaleString()}</p></div>
                <div><strong>Completed</strong><p>{reportRun.completedAt ? new Date(reportRun.completedAt).toLocaleString() : "Not recorded"}</p></div>
                <div><strong>Shared</strong><p>{reportRun.sharedAt ? new Date(reportRun.sharedAt).toLocaleString() : "Not recorded"}</p></div>
                <div><strong>Expires</strong><p>{reportRun.publicShareExpiresAt ? new Date(reportRun.publicShareExpiresAt).toLocaleString() : "Not set"}</p></div>
                <div><strong>Revoked</strong><p>{reportRun.shareRevokedAt ? new Date(reportRun.shareRevokedAt).toLocaleString() : "Active"}</p></div>
                <div><strong>Access count</strong><p>{reportRun.shareAccessCount}</p></div>
                <div><strong>Latest access</strong><p>{reportRun.latestShareAccessAt ? new Date(reportRun.latestShareAccessAt).toLocaleString() : "This is the first recorded access"}</p></div>
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Run summary</strong>
                    <p>{reportRun.generatedSummary ?? "No summary available."}</p>
                  </div>
                  {downloadUrl ? (
                    <a className="button button-primary" href={downloadUrl} target="_blank" rel="noreferrer">
                      Open verified download
                    </a>
                  ) : (
                    <button className="button button-primary" type="button" disabled>
                      Verify to unlock download
                    </button>
                  )}
                </div>
              </div>
              {reportRun.recentShareAccesses.length ? (
                <div className="workspace-note-grid">
                  {reportRun.recentShareAccesses.map((entry, index) => (
                    <p key={`${entry.accessedAt}-${index}`}>
                      <strong>Access</strong>: {new Date(entry.accessedAt).toLocaleString()}
                      {entry.ipAddress ? ` | ${entry.ipAddress}` : ""}
                    </p>
                  ))}
                </div>
              ) : null}
            </>
          ) : null}
        </article>
      </section>
    </SiteFrame>
  );
}
