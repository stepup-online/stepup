"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../../components/site-frame";
import { apiBase } from "../../../../lib/auth/api";

type SharedDocument = {
  id: string;
  title: string;
  excerpt: string;
  contentText: string;
  commentCount: number;
  childCount: number;
  versionCount: number;
  updatedAt: string;
  shareUrl: string | null;
  publishing: {
    heroTitle: string | null;
    heroSubtitle: string | null;
    accentColor: string;
    ctaLabel: string;
  };
  collaborationSummary: {
    accessMode: string;
    reviewMode: string;
    requiredReviewerCount: number;
    approvedReviewerCount: number;
  };
};

export default function SharedDocumentPage({
  params
}: {
  params: Promise<{ token: string }>;
}) {
  const [document, setDocument] = useState<SharedDocument | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const resolved = await params;
        const response = await fetch(`${apiBase}/api/v1/documents/share/${resolved.token}`);
        const body = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error((body as { message?: string }).message ?? "Unable to load shared document.");
        }

        setDocument(body as SharedDocument);
        setError(null);
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "Unable to load shared document.");
      }
    };

    void load();
  }, [params]);

  return (
    <SiteFrame>
      <section
        className="page-hero compact-hero"
        style={{
          background: document
            ? `linear-gradient(135deg, ${document.publishing.accentColor}22, #f7f2ec 60%)`
            : undefined
        }}
      >
        <div className="page-copy">
          <div className="eyebrow">StepUp Documents</div>
          <h1>{document?.publishing.heroTitle ?? document?.title ?? "Shared document"}</h1>
          <p>
            {document?.publishing.heroSubtitle ??
              document?.excerpt ??
              "Loading public document presentation."}
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/">
              StepUp home
            </Link>
            <Link className="button button-secondary" href="/workspace/documents">
              {document?.publishing.ctaLabel ?? "Open StepUp"}
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Public view</div>
          <h2>{document?.title ?? "Loading document..."}</h2>
          {error ? <p className="form-error">{error}</p> : null}
          {document ? (
            <>
              <div className="workspace-metrics">
                <div>
                  <strong>Access</strong>
                  <p>{document.collaborationSummary.accessMode}</p>
                </div>
                <div>
                  <strong>Review mode</strong>
                  <p>{document.collaborationSummary.reviewMode}</p>
                </div>
                <div>
                  <strong>Approvals</strong>
                  <p>
                    {document.collaborationSummary.approvedReviewerCount}/
                    {document.collaborationSummary.requiredReviewerCount}
                  </p>
                </div>
                <div>
                  <strong>Versions</strong>
                  <p>{document.versionCount}</p>
                </div>
                <div>
                  <strong>Comments</strong>
                  <p>{document.commentCount}</p>
                </div>
                <div>
                  <strong>Updated</strong>
                  <p>{new Date(document.updatedAt).toLocaleString()}</p>
                </div>
              </div>
              <div className="stack-list" style={{ marginTop: "1rem" }}>
                <div className="stack-item">
                  <strong>Document body</strong>
                  <p style={{ whiteSpace: "pre-wrap" }}>{document.contentText || "No public content."}</p>
                </div>
              </div>
            </>
          ) : !error ? (
            <p className="muted">Loading shared document...</p>
          ) : null}
        </article>
      </section>
    </SiteFrame>
  );
}
