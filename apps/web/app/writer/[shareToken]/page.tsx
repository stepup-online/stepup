"use client";

import DOMPurify from "isomorphic-dompurify";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { apiRequest } from "../../../lib/auth/api";

type PublicWriterDocument = {
  id: string;
  title: string;
  contentText: string;
  status: string;
  templateName: string | null;
  updatedAt: string;
};

export default function PublicWriterDocumentPage() {
  const params = useParams<{ shareToken: string }>();
  const shareToken = String(params?.shareToken ?? "");
  const [document, setDocument] = useState<PublicWriterDocument | null>(null);
  const [message, setMessage] = useState("Loading shared document...");

  useEffect(() => {
    if (!shareToken) {
      setMessage("Shared document not found.");
      return;
    }

    void (async () => {
      try {
        const result = await apiRequest<PublicWriterDocument>(
          `/api/v1/writer/public/${shareToken}`,
        );
        setDocument(result);
        setMessage("");
      } catch (error) {
        setDocument(null);
        setMessage(
          error instanceof Error
            ? error.message
            : "Unable to load shared document.",
        );
      }
    })();
  }, [shareToken]);

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Writer</div>
          <h1>{document?.title ?? "Shared document"}</h1>
          <p>
            {document
              ? "A shared StepUp Writer document."
              : "This shared document is only available while its share link is active."}
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/">
              Home
            </Link>
            <Link className="button button-secondary" href="/help">
              Help
            </Link>
          </div>
        </div>
      </section>
      <section className="section workspace-grid">
        <article className="panel auth-card workspace-wide">
          {document ? (
            <div className="stack-list">
              <div className="stack-item">
                <strong>Template</strong>
                <p>{document.templateName ?? "Custom document"}</p>
              </div>
              <div className="stack-item">
                <strong>Status</strong>
                <p>{document.status}</p>
              </div>
              <div className="stack-item">
                <strong>Updated</strong>
                <p>{new Date(document.updatedAt).toLocaleString()}</p>
              </div>
              <div className="stack-item">
                <strong>Content</strong>
                {/* Sanitize input to prevent XSS */}
                <div
                  dangerouslySetInnerHTML={{
                    __html: DOMPurify.sanitize(document.contentText),
                  }}
                />
              </div>
            </div>
          ) : (
            <p className="muted">{message}</p>
          )}
        </article>
      </section>
    </SiteFrame>
  );
}
