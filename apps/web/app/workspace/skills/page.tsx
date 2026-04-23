"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type Skill = {
  name: string;
  description: string;
  category: string;
  inputSchema: Record<string, unknown>;
};

type ExecutionResult = {
  id: string;
  skillName: string;
  output: Record<string, unknown>;
  status: "success" | "error";
};

export default function WorkspaceSkillsPage() {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [selectedSkill, setSelectedSkill] = useState<string>("seo-analyze");

  async function loadSkills() {
    const token = getAuthToken();
    if (!token) { setError("Sign in first."); setLoading(false); return; }
    setLoading(true); setError(null);
    try {
      const res = await authorizedRequest<{ skills: Skill[] }>("/api/v1/skills", token);
      setSkills(res.skills ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load skills.");
    } finally { setLoading(false); }
  }

  useEffect(() => { void loadSkills(); }, []);

  async function executeSkill(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setStatus("Executing skill...");
    setResult(null);
    try {
      const payload: Record<string, unknown> = {};
      const entries = Array.from(formData.entries());
      for (const [key, value] of entries) {
        if (key === "skillName") continue;
        payload[key] = String(value);
      }
      const res = await authorizedRequest<ExecutionResult>("/api/v1/skills/execute", token, {
        method: "POST",
        body: JSON.stringify({ name: selectedSkill, payload })
      });
      setResult(res);
      setStatus("Skill executed.");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Execution failed.");
    }
  }

  const selectedSkillDef = skills.find(s => s.name === selectedSkill);

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">Specialized Skills</div>
          <h1>Run AI-powered skills for SEO, design, testing, and security.</h1>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">Back to workspace</Link>
            <Link className="button button-secondary" href="/workspace/agents">Agent Swarm</Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Available Skills</div>
          {loading ? <p className="muted">Loading...</p> : null}
          <div className="workspace-list">
            {skills.map(skill => (
              <button
                key={skill.name}
                type="button"
                className={`workspace-list-item workspace-list-button ${selectedSkill === skill.name ? "is-active" : ""}`}
                onClick={() => { setSelectedSkill(skill.name); setResult(null); }}
              >
                <div>
                  <strong>{skill.name}</strong>
                  <p>{skill.description}</p>
                  <p className="muted">Category: {skill.category}</p>
                </div>
              </button>
            ))}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Execute: {selectedSkill}</div>
          {selectedSkillDef ? (
            <form className="auth-form workspace-form" action={(d) => void executeSkill(d)}>
              <p className="muted">{selectedSkillDef.description}</p>
              {Object.entries(selectedSkillDef.inputSchema).map(([key, def]) => (
                <label className="field" key={key}>
                  <span>{key}</span>
                  <input name={key} placeholder={String((def as any)?.description ?? key)} required={!(def as any)?.optional} />
                </label>
              ))}
              <button className="button button-primary" type="submit">Execute Skill</button>
            </form>
          ) : (
            <p className="muted">Select a skill to execute.</p>
          )}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Result</div>
          {result ? (
            <div className="stack-list">
              <div className="stack-item">
                <strong>{result.skillName}</strong>
                <p>Status: <span className={result.status === "success" ? "success" : "form-error"}>{result.status}</span></p>
              </div>
              <div className="stack-item">
                <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{JSON.stringify(result.output, null, 2)}</pre>
              </div>
            </div>
          ) : (
            <p className="muted">No execution yet.</p>
          )}
          {status ? <p className="muted">{status}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
