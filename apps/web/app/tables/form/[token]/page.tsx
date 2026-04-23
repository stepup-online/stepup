"use client";

import Link from "next/link";
import { use, useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../../components/site-frame";
import { apiBase } from "../../../../lib/auth/api";

type PublicTableField = {
  key: string;
  name: string;
  type: string;
  isRequired: boolean;
  options?: Record<string, unknown> | null;
};

type PublicTableForm = {
  table: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
  };
  form: {
    title: string;
    description: string;
    submitLabel: string;
    successMessage: string;
  };
  fields: PublicTableField[];
};

function getFieldChoices(field: PublicTableField) {
  const choices = field.options?.choices;
  if (!Array.isArray(choices)) {
    return [];
  }

  return choices
    .map((choice) => String(choice).trim())
    .filter(Boolean);
}

export default function PublicTableFormPage({
  params
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [form, setForm] = useState<PublicTableForm | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const fields = useMemo(() => form?.fields ?? [], [form]);

  async function loadForm(currentToken: string) {
    const response = await fetch(`${apiBase}/api/v1/tables/form/${currentToken}`);
    const body = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error((body as { message?: string }).message ?? "Unable to load public table form.");
    }

    return body as PublicTableForm;
  }

  useEffect(() => {
    if (!token) {
      return;
    }

    setLoading(true);
    setError(null);
    void loadForm(token)
      .then((result) => {
        setForm(result);
        setMessage(null);
      })
      .catch((requestError) => {
        setError(requestError instanceof Error ? requestError.message : "Unable to load public table form.");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [token]);

  async function handleSubmit(formData: FormData) {
    if (!token || !form) {
      setError("Public table form is unavailable.");
      return;
    }

    setSubmitting(true);
    setMessage("Submitting...");
    setError(null);

    try {
      const data = Object.fromEntries(
        fields.map((field) => {
          if (field.type === "multiselect") {
            return [
              field.key,
              formData
                .getAll(field.key)
                .map((value) => String(value).trim())
                .filter(Boolean)
                .join(", ")
            ];
          }

          return [field.key, String(formData.get(field.key) ?? "").trim()];
        })
      );

      const response = await fetch(`${apiBase}/api/v1/tables/form/${token}/submit`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ data })
      });
      const body = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error((body as { message?: string }).message ?? "Unable to submit public table form.");
      }

      setMessage((body as { message?: string }).message ?? form.form.successMessage);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to submit public table form.");
      setMessage(null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Tables</div>
          <h1>{form?.form.title ?? "Public form"}</h1>
          <p>
            {form?.form.description ||
              form?.table.description ||
              "Submit structured data into a live StepUp table without entering the workspace."}
          </p>
          <div className="hero-actions">
            <Link className="button button-secondary" href="/">
              StepUp home
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Table</div>
          <h2>{form?.table.name ?? "Loading..."}</h2>
          <div className="workspace-metrics">
            <div><strong>Slug</strong><p>{form?.table.slug ?? "--"}</p></div>
            <div><strong>Fields</strong><p>{fields.length}</p></div>
          </div>
          {loading ? <p className="muted">Loading form...</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
          {message ? <p className="muted">{message}</p> : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Submission</div>
          <h2>Send structured data</h2>
          {form ? (
            <form className="auth-form workspace-form" action={(formData) => void handleSubmit(formData)}>
              {fields.map((field) => {
                const choices = getFieldChoices(field);

                if (field.type === "select" && choices.length > 0) {
                  return (
                    <label className="field" key={field.key}>
                      <span>{field.name}</span>
                      <select name={field.key} required={field.isRequired} defaultValue="">
                        <option value="" disabled>
                          Select {field.name}
                        </option>
                        {choices.map((choice) => (
                          <option key={`${field.key}-${choice}`} value={choice}>
                            {choice}
                          </option>
                        ))}
                      </select>
                    </label>
                  );
                }

                if (field.type === "multiselect" && choices.length > 0) {
                  return (
                    <fieldset className="field" key={field.key}>
                      <legend>{field.name}</legend>
                      <div className="stack-list">
                        {choices.map((choice) => (
                          <label
                            key={`${field.key}-${choice}`}
                            className="field"
                            style={{ alignItems: "center", gap: "0.5rem", flexDirection: "row" }}
                          >
                            <input name={field.key} type="checkbox" value={choice} />
                            <span>{choice}</span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  );
                }

                if (field.type === "boolean") {
                  return (
                    <label className="field" key={field.key}>
                      <span>{field.name}</span>
                      <select name={field.key} required={field.isRequired} defaultValue="">
                        <option value="" disabled>
                          Select an option
                        </option>
                        <option value="true">Yes</option>
                        <option value="false">No</option>
                      </select>
                    </label>
                  );
                }

                const inputType =
                  field.type === "email"
                    ? "email"
                    : field.type === "url"
                      ? "url"
                      : field.type === "number"
                        ? "number"
                        : field.type === "date"
                          ? "date"
                          : "text";

                return (
                  <label className="field" key={field.key}>
                    <span>{field.name}</span>
                    <input
                      name={field.key}
                      type={inputType}
                      required={field.isRequired}
                      placeholder={`${field.name} (${field.type})`}
                    />
                  </label>
                );
              })}
              <button className="button button-primary" type="submit" disabled={submitting}>
                {submitting ? "Submitting..." : form.form.submitLabel}
              </button>
            </form>
          ) : (
            <p className="muted">Form configuration is loading.</p>
          )}
        </article>
      </section>
    </SiteFrame>
  );
}
