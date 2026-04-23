"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { SiteFrame } from "../../../components/site-frame";
import { apiRequest } from "../../../lib/auth/api";

type PublicSurveyQuestion = {
  id: string;
  prompt: string;
  type: "TEXT" | "RATING" | "MCQ" | "NPS";
  options: string[] | null;
  orderNo: number;
  required: boolean;
};

type PublicSurvey = {
  id: string;
  publicToken: string | null;
  title: string;
  description: string | null;
  category: string;
  isAnonymous: boolean;
  questions: PublicSurveyQuestion[];
  thankYouTitle: string;
  thankYouMessage: string;
};

type PublicSurveySubmission = {
  id: string;
  submittedAt: string;
  score: number | null;
  followUpGuidance: {
    priority: string;
    owner: string;
    summary: string;
    actions: string[];
    suggestedMessage: string;
  };
};

export default function PublicSurveyPage() {
  const params = useParams<{ surveyToken: string }>();
  const searchParams = useSearchParams();
  const surveyToken = String(params?.surveyToken ?? "");
  const isEmbedded = useMemo(() => searchParams?.get("embed") === "1", [searchParams]);
  const [survey, setSurvey] = useState<PublicSurvey | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submission, setSubmission] = useState<PublicSurveySubmission | null>(null);

  useEffect(() => {
    if (!surveyToken) {
      return;
    }

    setMessage("Loading survey...");
    setError(null);

    void apiRequest<PublicSurvey>(`/api/v1/survey/public/${surveyToken}`)
      .then((result) => {
        setSurvey(result);
        setMessage("Survey loaded.");
      })
      .catch((requestError) => {
        setError(requestError instanceof Error ? requestError.message : "Unable to load survey.");
        setMessage(null);
      });
  }, [surveyToken]);

  async function handleSubmit(formData: FormData) {
    if (!survey) {
      return;
    }

    setMessage("Submitting survey response...");
    setError(null);

    const answers = Object.fromEntries(
      survey.questions.map((question) => {
        const rawValue = formData.get(`question-${question.id}`);

        if (question.type === "RATING" || question.type === "NPS") {
          return [question.id, Number(rawValue ?? 0)];
        }

        return [question.id, String(rawValue ?? "")];
      })
    );

    try {
      const result = await apiRequest<PublicSurveySubmission>(`/api/v1/survey/public/${surveyToken}/responses`, {
        method: "POST",
        body: JSON.stringify({
          responderRef: String(formData.get("responderRef") ?? "").trim() || undefined,
          answers
        })
      });
      setSubmission(result);
      setSubmitted(true);
      setMessage("Response submitted. Thank you.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to submit response.");
      setMessage(null);
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Survey</div>
          <h1>{survey?.title ?? "Public survey"}</h1>
          <p>
            {survey?.description ??
              "Share quick feedback through a StepUp survey link."}
          </p>
          {!isEmbedded ? (
            <div className="hero-actions">
              <Link className="button button-primary" href="/">
                Home
              </Link>
              <Link className="button button-secondary" href="/help">
                Help Center
              </Link>
            </div>
          ) : null}
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Response form</div>
          <h2>{survey?.category ?? "Survey"}</h2>
          {message ? <p className="muted">{message}</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
          {survey ? (
            submitted ? (
                <div className="workspace-list">
                  <div className="workspace-list-item">
                    <div>
                      <strong>{survey.thankYouTitle}</strong>
                      <p>{survey.thankYouMessage}</p>
                      {submission?.followUpGuidance ? <p>{submission.followUpGuidance.suggestedMessage}</p> : null}
                      {submission?.followUpGuidance ? <p>{submission.followUpGuidance.actions.join(" ")}</p> : null}
                    </div>
                    <span>{submission?.score !== null && submission?.score !== undefined ? submission.score.toFixed(1) : "Submitted"}</span>
                  </div>
                </div>
            ) : (
              <form className="auth-form workspace-form" action={(formData) => void handleSubmit(formData)}>
                <label className="field">
                  <span>Reference</span>
                  <input
                    name="responderRef"
                    placeholder={survey.isAnonymous ? "Optional reference" : "Name, email, or customer reference"}
                  />
                </label>
                {survey.questions.map((question) => {
                  const fieldName = `question-${question.id}`;

                  if (question.type === "RATING" || question.type === "NPS") {
                    return (
                      <label className="field" key={question.id}>
                        <span>{question.prompt}</span>
                        <input name={fieldName} type="number" min={1} max={10} defaultValue={8} required={question.required} />
                      </label>
                    );
                  }

                  if (question.type === "MCQ") {
                    return (
                      <label className="field" key={question.id}>
                        <span>{question.prompt}</span>
                        <select name={fieldName} defaultValue="" required={question.required}>
                          <option value="" disabled>
                            Select one
                          </option>
                          {(question.options ?? []).map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                      </label>
                    );
                  }

                  return (
                    <label className="field" key={question.id}>
                      <span>{question.prompt}</span>
                      <textarea name={fieldName} rows={3} placeholder="Share your response" required={question.required} />
                    </label>
                  );
                })}
                <button className="button button-primary" type="submit">
                  Submit response
                </button>
              </form>
            )
          ) : null}
        </article>
      </section>
    </SiteFrame>
  );
}
