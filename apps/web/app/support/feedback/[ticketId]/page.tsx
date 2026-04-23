"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { SiteFrame } from "../../../../components/site-frame";
import { apiRequest } from "../../../../lib/auth/api";

type PublicCsatTicket = {
  id: string;
  title: string;
  status: string;
  requesterName: string | null;
  requesterEmailMasked: string;
  inbox: string;
  resolvedAt: string | null;
  csatScore: number | null;
  csatFeedback: string | null;
  canSubmit: boolean;
};

const supportFeedbackStorageKey = "stepup_support_feedback_email";

export default function SupportFeedbackPage() {
  const params = useParams<{ ticketId: string }>();
  const ticketId = String(params?.ticketId ?? "");
  const [ticket, setTicket] = useState<PublicCsatTicket | null>(null);
  const [email, setEmail] = useState("");
  const [score, setScore] = useState("5");
  const [feedback, setFeedback] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ticketId) {
      setError("Missing ticket id.");
      setLoading(false);
      return;
    }

    void apiRequest<PublicCsatTicket>(`/api/v1/desk/public/tickets/${ticketId}/csat`)
      .then((result) => {
        setTicket(result);
        setLoading(false);
      })
      .catch((requestError) => {
        setError(requestError instanceof Error ? requestError.message : "Unable to load ticket.");
        setLoading(false);
      });
  }, [ticketId]);

  useEffect(() => {
    if (typeof window === "undefined" || !ticketId) {
      return;
    }

    try {
      const raw = window.localStorage.getItem(`${supportFeedbackStorageKey}:${ticketId}`);
      if (raw) {
        setEmail(raw);
      }
    } catch {
      // Ignore invalid persisted email state.
    }
  }, [ticketId]);

  async function handleSubmit(formData: FormData) {
    if (!ticketId) {
      return;
    }

    setMessage("Submitting feedback...");
    setError(null);

    try {
      const result = await apiRequest<{ csatScore: number | null; csatFeedback: string | null }>(
        `/api/v1/desk/public/tickets/${ticketId}/csat`,
        {
          method: "POST",
          body: JSON.stringify({
            requesterEmail: String(formData.get("requesterEmail") ?? "").trim(),
            score: Number(formData.get("score") ?? 5),
            feedback: String(formData.get("feedback") ?? "").trim() || undefined
          })
        }
      );

      setTicket((current) =>
        current
          ? {
              ...current,
              csatScore: result.csatScore,
              csatFeedback: result.csatFeedback
            }
          : current
      );
      if (typeof window !== "undefined") {
        window.localStorage.setItem(
          `${supportFeedbackStorageKey}:${ticketId}`,
          String(formData.get("requesterEmail") ?? "").trim()
        );
      }
      setMessage("Thank you. Your feedback has been recorded.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to submit feedback.");
      setMessage(null);
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Support</div>
          <h1>Rate your support experience.</h1>
          <p>
            Share a quick CSAT score for your resolved ticket so the support team can improve
            follow-through and resolution quality.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/">
              Home
            </Link>
            <Link className="button button-secondary" href="/help">
              Help Center
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Ticket feedback</div>
          <h2>{ticket?.title ?? "Loading support ticket"}</h2>
          {loading ? <p className="muted">Loading ticket details...</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
          {ticket ? (
            <>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Inbox</strong>
                    <p>{ticket.inbox}</p>
                  </div>
                  <span>{ticket.status}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Requester</strong>
                    <p>{ticket.requesterName ?? ticket.requesterEmailMasked}</p>
                  </div>
                  <span>{ticket.requesterEmailMasked}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Resolved</strong>
                    <p>{ticket.resolvedAt ? new Date(ticket.resolvedAt).toLocaleString() : "Not resolved yet"}</p>
                  </div>
                  <span>{ticket.csatScore ? `${ticket.csatScore}/5` : "Awaiting feedback"}</span>
                </div>
              </div>

              {ticket.canSubmit ? (
                <form className="auth-form workspace-form" action={(formData) => void handleSubmit(formData)}>
                  <label className="field">
                    <span>Email confirmation</span>
                    <input
                      name="requesterEmail"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="Enter the requester email for this ticket"
                      required
                    />
                  </label>
                  <label className="field">
                    <span>CSAT score</span>
                    <select
                      name="score"
                      value={score}
                      onChange={(event) => setScore(event.target.value)}
                    >
                      <option value="5">5 - Excellent</option>
                      <option value="4">4 - Good</option>
                      <option value="3">3 - Okay</option>
                      <option value="2">2 - Poor</option>
                      <option value="1">1 - Very poor</option>
                    </select>
                  </label>
                  <label className="field">
                    <span>Feedback</span>
                    <textarea
                      name="feedback"
                      rows={4}
                      value={feedback}
                      onChange={(event) => setFeedback(event.target.value)}
                      placeholder="Tell us what went well or what still needs improvement."
                    />
                  </label>
                  {message ? <p className="muted">{message}</p> : null}
                  <button className="button button-primary" type="submit">
                    Submit feedback
                  </button>
                </form>
              ) : (
                <p className="muted">
                  CSAT is available once the ticket reaches a resolved or closed state.
                </p>
              )}
              {ticket.csatScore ? (
                <div className="workspace-list">
                  <div className="workspace-list-item">
                    <div>
                      <strong>Recorded feedback</strong>
                      <p>{ticket.csatFeedback ?? "No written note shared."}</p>
                    </div>
                    <span>{ticket.csatScore}/5</span>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </article>
      </section>
    </SiteFrame>
  );
}
