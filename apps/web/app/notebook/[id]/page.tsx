"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { apiRequest } from "../../../lib/auth/api";

type PublicNotebookNote = {
  id: string;
  title: string;
  content: string;
  noteType: string;
  color: string | null;
  tags: string[] | null;
  reminderAt: string | null;
  updatedAt: string;
};

export default function PublicNotebookNotePage() {
  const params = useParams<{ id: string }>();
  const noteId = String(params?.id ?? "");
  const [note, setNote] = useState<PublicNotebookNote | null>(null);
  const [message, setMessage] = useState("Loading note...");

  useEffect(() => {
    if (!noteId) {
      setMessage("Public note not found.");
      return;
    }

    void (async () => {
      try {
        const result = await apiRequest<PublicNotebookNote>(`/api/v1/notebook/public/notes/${noteId}`);
        setNote(result);
        setMessage("");
      } catch (error) {
        setNote(null);
        setMessage(error instanceof Error ? error.message : "Unable to load public note.");
      }
    })();
  }, [noteId]);

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Notebook</div>
          <h1>{note?.title ?? "Public note"}</h1>
          <p>
            {note
              ? "A shared notebook card from StepUp."
              : "This note is only available when the owner has enabled public sharing."}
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
          {note ? (
            <div className="stack-list">
              <div className="stack-item">
                <strong>Type</strong>
                <p>{note.noteType}</p>
              </div>
              <div className="stack-item">
                <strong>Updated</strong>
                <p>{new Date(note.updatedAt).toLocaleString()}</p>
              </div>
              {note.reminderAt ? (
                <div className="stack-item">
                  <strong>Reminder</strong>
                  <p>{new Date(note.reminderAt).toLocaleString()}</p>
                </div>
              ) : null}
              <div className="stack-item">
                <strong>Tags</strong>
                <p>{note.tags?.length ? note.tags.join(", ") : "No tags"}</p>
              </div>
              <div className="stack-item">
                <strong>Content</strong>
                <p>{note.content}</p>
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
