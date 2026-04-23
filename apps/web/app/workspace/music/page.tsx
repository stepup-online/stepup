"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { apiBase, authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type MusicProject = {
  id: string;
  title: string;
  prompt: string;
  lyricsIdea: string | null;
  genre: string;
  mood: string;
  tempo: number;
  energy: number;
  status: string;
};

type MusicRender = {
  id: string;
  projectId: string | null;
  title: string;
  style: string;
  target: string | null;
  summary: string | null;
  status: string;
  durationSeconds: number;
  audioUrl: string | null;
};

type MusicOverview = {
  metrics: {
    totalProjects: number;
    activeProjects: number;
    totalRenders: number;
    readyRenders: number;
    renderingRenders: number;
  };
  projects: MusicProject[];
  renders: MusicRender[];
};

type MusicProjectReport = {
  project: {
    id: string;
    title: string;
    genre: string;
    mood: string;
    tempo: number;
    energy: number;
    status: string;
  };
  totals: {
    renders: number;
    readyRenders: number;
    queuedRenders: number;
    totalDurationSeconds: number;
  };
  latestRenders: MusicRender[];
  promptPreview: string;
  lyricsPreview: string | null;
};

const musicStackNotes = [
  "Prompt-to-track composition shell with reusable templates",
  "Genre, mood, tempo, and lyric controls for credible creative direction",
  "Future open model/provider routing for stems, vocals, and instrumental renders",
  "Approval, publishing, and workspace handoff through StepUp Automate"
];

function formatDuration(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function WorkspaceMusicPage() {
  const [prompt, setPrompt] = useState(
    "Create an uplifting product-launch song for an India-first business operating system with cinematic energy and a memorable hook."
  );
  const [genre, setGenre] = useState("cinematic-pop");
  const [mood, setMood] = useState("uplifting");
  const [tempo, setTempo] = useState(118);
  const [energy, setEnergy] = useState(72);
  const [lyricsIdea, setLyricsIdea] = useState(
    "Theme: one operating system, one AI brain, one team moving in rhythm."
  );
  const [overview, setOverview] = useState<MusicOverview | null>(null);
  const [activeProjectId, setActiveProjectId] = useState("");
  const [activeRenderId, setActiveRenderId] = useState("");
  const [report, setReport] = useState<MusicProjectReport | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const activeProject = useMemo(
    () => overview?.projects.find((project) => project.id === activeProjectId) ?? overview?.projects[0] ?? null,
    [activeProjectId, overview?.projects]
  );

  const activeRender = useMemo(
    () => overview?.renders.find((render) => render.id === activeRenderId) ?? overview?.renders[0] ?? null,
    [activeRenderId, overview?.renders]
  );

  const creativeDirection = useMemo(
    () =>
      [
        `Genre: ${genre}`,
        `Mood: ${mood}`,
        `Tempo: ${tempo} BPM`,
        `Energy: ${energy}%`,
        tempo > 125 || energy > 75 ? "Energy profile: launch-ready and urgent" : "Energy profile: steady and anthemic"
      ].join(" | "),
    [energy, genre, mood, tempo]
  );

  async function loadData() {
    const token = getAuthToken();
    if (!token) {
      setError("Sign in first to open StepUp Music.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const result = await authorizedRequest<MusicOverview>("/api/v1/music/overview", token);
      setOverview(result);
      setActiveProjectId((current) =>
        result.projects.some((project) => project.id === current) ? current : result.projects[0]?.id ?? ""
      );
      setActiveRenderId((current) =>
        result.renders.some((render) => render.id === current) ? current : result.renders[0]?.id ?? ""
      );
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load StepUp Music.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeProject) {
      setReport(null);
      return;
    }

    void authorizedRequest<MusicProjectReport>(`/api/v1/music/projects/${activeProject.id}/report`, token)
      .then(setReport)
      .catch(() => setReport(null));
  }, [activeProject?.id]);

  async function handleCreateProject() {
    const token = getAuthToken();
    if (!token) return;

    const title = prompt.slice(0, 60) || "Untitled music project";

    setMessage("Saving music project...");
    try {
      await authorizedRequest("/api/v1/music/projects", token, {
        method: "POST",
        body: JSON.stringify({
          title,
          prompt,
          lyricsIdea,
          genre,
          mood,
          tempo,
          energy,
          status: "ACTIVE"
        })
      });
      setMessage("Music project created.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create music project.");
    }
  }

  async function handleCreateRender() {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Creating render...");
    try {
      await authorizedRequest("/api/v1/music/renders", token, {
        method: "POST",
        body: JSON.stringify({
          projectId: activeProject?.id,
          title: activeProject?.title ?? (prompt.slice(0, 60) || "Untitled render"),
          style: genre,
          target: "Voice + Music handoff",
          summary: creativeDirection,
          status: "QUEUED",
          durationSeconds: 0
        })
      });
      setMessage("Render created.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create render.");
    }
  }

  async function handleUpdateRenderStatus(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeRender) return;

    setMessage("Updating render...");
    try {
      await authorizedRequest(`/api/v1/music/renders/${activeRender.id}/status`, token, {
        method: "POST",
        body: JSON.stringify({
          status: String(formData.get("statusAction") ?? activeRender.status),
          durationSeconds: Number(formData.get("durationSeconds") ?? activeRender.durationSeconds),
          summary: String(formData.get("summary") ?? activeRender.summary ?? "").trim() || undefined,
          audioUrl: String(formData.get("audioUrl") ?? activeRender.audioUrl ?? "").trim() || undefined
        })
      });
      setMessage("Render updated.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update render.");
    }
  }

  async function handleExportProject(format: "json" | "txt") {
    const token = getAuthToken();
    if (!token || !activeProject) return;
    setMessage("Preparing music export...");
    const response = await fetch(
      `${apiBase}/api/v1/music/projects/${activeProject.id}/export?format=${format}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!response.ok) {
      setMessage("Unable to export music project.");
      return;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `stepup-music-${activeProject.id}.${format}`;
    anchor.click();
    URL.revokeObjectURL(url);
    setMessage("Music export downloaded.");
  }

  async function handleDuplicateProject() {
    const token = getAuthToken();
    if (!token || !activeProject) return;
    setMessage("Duplicating project...");
    await authorizedRequest(`/api/v1/music/projects/${activeProject.id}/duplicate`, token, {
      method: "POST"
    });
    setMessage("Music project duplicated.");
    await loadData();
  }

  async function handleDeleteProject() {
    const token = getAuthToken();
    if (!token || !activeProject) return;
    setMessage("Deleting project...");
    await authorizedRequest(`/api/v1/music/projects/${activeProject.id}`, token, {
      method: "DELETE"
    });
    setMessage("Music project deleted.");
    await loadData();
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Music</div>
          <h1>Prompt-to-track music generation with genre control, lyric direction, and reusable audio concepts.</h1>
          <p>
            StepUp Music now stores project briefs and render jobs in the workspace instead of staying frontend-only.
            Prompt tracks, stage render queues, and move approved audio concepts through the suite.
          </p>
          <p className="muted">
            This remains a foundation slice: the orchestration layer is local and tenant-scoped, while actual audio
            provider execution and media storage still come next.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">
              Workspace
            </Link>
            <Link className="button button-secondary" href="/workspace/voice">
              Open StepUp Voice
            </Link>
            <button className="button button-secondary" type="button" onClick={() => void handleCreateProject()}>
              Save project
            </button>
            <button className="button button-secondary" type="button" onClick={() => void handleCreateRender()}>
              Queue render
            </button>
          </div>
        </div>
      </section>

      <section className="section workspace-grid music-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Compose</div>
          <h2>Track brief</h2>
          <form className="auth-form workspace-form">
            <label className="field">
              <span>Song prompt</span>
              <textarea rows={6} value={prompt} onChange={(event) => setPrompt(event.target.value)} />
            </label>
            <label className="field">
              <span>Lyrics concept</span>
              <textarea rows={5} value={lyricsIdea} onChange={(event) => setLyricsIdea(event.target.value)} />
            </label>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Controls</div>
          <h2>Genre, mood, and energy</h2>
          <form className="auth-form workspace-form">
            <label className="field">
              <span>Genre</span>
              <select value={genre} onChange={(event) => setGenre(event.target.value)}>
                <option value="cinematic-pop">Cinematic pop</option>
                <option value="electronic">Electronic</option>
                <option value="indie-acoustic">Indie acoustic</option>
                <option value="afro-house">Afro house</option>
              </select>
            </label>
            <label className="field">
              <span>Mood</span>
              <select value={mood} onChange={(event) => setMood(event.target.value)}>
                <option value="uplifting">Uplifting</option>
                <option value="focused">Focused</option>
                <option value="emotional">Emotional</option>
                <option value="aggressive">Aggressive</option>
              </select>
            </label>
            <label className="field">
              <span>Tempo</span>
              <input
                type="range"
                min="72"
                max="160"
                value={tempo}
                onChange={(event) => setTempo(Number(event.target.value))}
              />
            </label>
            <label className="field">
              <span>Energy</span>
              <input
                type="range"
                min="10"
                max="100"
                value={energy}
                onChange={(event) => setEnergy(Number(event.target.value))}
              />
            </label>
          </form>
          <div className="stack-item">
            <strong>Creative direction</strong>
            <p>{creativeDirection}</p>
          </div>
          <div className="workspace-metrics">
            <div><strong>Projects</strong><p>{overview?.metrics.totalProjects ?? 0}</p></div>
            <div><strong>Renders</strong><p>{overview?.metrics.totalRenders ?? 0}</p></div>
            <div><strong>Ready</strong><p>{overview?.metrics.readyRenders ?? 0}</p></div>
            <div><strong>Rendering</strong><p>{overview?.metrics.renderingRenders ?? 0}</p></div>
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Render preview</div>
          <h2>Generation plan</h2>
          <div className="music-preview-grid">
            <div className="voice-output-card">
              <strong>Prompt package</strong>
              <div className="voice-transcript">
                <pre>{prompt}</pre>
              </div>
            </div>
            <div className="voice-output-card">
              <strong>Lyrics seed</strong>
              <div className="voice-transcript">
                <pre>{lyricsIdea}</pre>
              </div>
            </div>
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Projects</div>
          <h2>{activeProject?.title ?? "Choose a project"}</h2>
          {report ? (
            <div className="workspace-metrics">
              <div><strong>Renders</strong><p>{report.totals.renders}</p></div>
              <div><strong>Ready</strong><p>{report.totals.readyRenders}</p></div>
              <div><strong>Queued</strong><p>{report.totals.queuedRenders}</p></div>
              <div><strong>Duration</strong><p>{formatDuration(report.totals.totalDurationSeconds)}</p></div>
            </div>
          ) : null}
          <div className="workspace-list">
            {overview?.projects.length ? overview.projects.map((project) => (
              <button
                key={project.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeProject?.id === project.id ? " is-active" : ""}`}
                onClick={() => setActiveProjectId(project.id)}
              >
                <div>
                  <strong>{project.title}</strong>
                  <p>{project.genre} | {project.mood} | {project.tempo} BPM</p>
                  <p>{project.prompt}</p>
                </div>
                <span>{project.status}</span>
              </button>
            )) : <p className="muted">{loading ? "Loading projects..." : "No music projects yet."}</p>}
          </div>
          {activeProject ? (
            <div className="hero-actions">
              <button className="button button-secondary" type="button" onClick={() => void handleExportProject("json")}>
                Export JSON
              </button>
              <button className="button button-secondary" type="button" onClick={() => void handleExportProject("txt")}>
                Export TXT
              </button>
              <button className="button button-secondary" type="button" onClick={() => void handleDuplicateProject()}>
                Duplicate
              </button>
              <button className="button button-secondary" type="button" onClick={() => void handleDeleteProject()}>
                Delete
              </button>
            </div>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Render queue</div>
          <h2>Generation status</h2>
          <div className="workspace-list">
            {overview?.renders.length ? overview.renders.map((job) => (
              <button
                key={job.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeRender?.id === job.id ? " is-active" : ""}`}
                onClick={() => setActiveRenderId(job.id)}
              >
                <div>
                  <strong>{job.title}</strong>
                  <p>{job.target ?? "StepUp Music"} | {formatDuration(job.durationSeconds)}</p>
                </div>
                <span>{job.status}</span>
              </button>
            )) : <p className="muted">{loading ? "Loading renders..." : "No render jobs yet."}</p>}
          </div>

          {activeRender ? (
            <form className="auth-form workspace-form" action={(fd) => void handleUpdateRenderStatus(fd)}>
              <label className="field">
                <span>Status</span>
                <input name="statusAction" defaultValue={activeRender.status} />
              </label>
              <label className="field">
                <span>Duration seconds</span>
                <input name="durationSeconds" type="number" min="0" defaultValue={activeRender.durationSeconds} />
              </label>
              <label className="field">
                <span>Summary</span>
                <textarea name="summary" rows={4} defaultValue={activeRender.summary ?? ""} />
              </label>
              <label className="field">
                <span>Audio URL</span>
                <input name="audioUrl" defaultValue={activeRender.audioUrl ?? ""} placeholder="https://..." />
              </label>
              <button className="button button-secondary" type="submit">
                Update render
              </button>
            </form>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Foundation scope</div>
          <h2>Platform direction</h2>
          <div className="stack-list">
            {musicStackNotes.map((note) => (
              <div className="stack-item" key={note}>
                <strong>{note}</strong>
                <p>Product framing for the broader StepUp Music system.</p>
              </div>
            ))}
          </div>
          {message ? <p className="muted">{message}</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Suite handoff</div>
          <h2>Where StepUp Music plugs in next</h2>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>StepUp Voice</strong>
                <p>Pair spoken hooks and narration with generated music beds for launch assets.</p>
              </div>
              <Link className="button button-secondary" href="/workspace/voice">
                Open
              </Link>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>StepUp Automate</strong>
                <p>Future render pipelines, approvals, and publishing workflows should run through Automate.</p>
              </div>
              <Link className="button button-secondary" href="/workspace/automate">
                Open
              </Link>
            </div>
            <div className="workspace-list-item">
              <div>
                <strong>StepUp Documents</strong>
                <p>Store lyric sheets, concept notes, and release briefs inside the workspace knowledge layer.</p>
              </div>
              <Link className="button button-secondary" href="/workspace/documents">
                Open
              </Link>
            </div>
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
