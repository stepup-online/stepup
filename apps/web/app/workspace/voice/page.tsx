"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { apiBase, authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type SpeechRecognitionEventLike = Event & {
  resultIndex?: number;
  results: ArrayLike<{
    isFinal: boolean;
    0?: {
      transcript?: string;
    };
  }>;
};

type BrowserSpeechRecognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: Event & { error?: string }) => void) | null;
  onend: (() => void) | null;
};

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

type VoicePreset = {
  id: string;
  name: string;
  accent: string;
  useCase: string;
  tone: string;
  status: string;
};

type VoiceGeneration = {
  id: string;
  title: string;
  sourceTranscript: string | null;
  polishedTranscript: string | null;
  generationPrompt: string | null;
  language: string;
  cleanupMode: string;
  presetId: string | null;
  presetName: string | null;
  status: string;
  durationSeconds: number;
  outputText: string | null;
};

type VoiceOverview = {
  metrics: {
    totalPresets: number;
    activePresets: number;
    totalGenerations: number;
    readyGenerations: number;
    renderingGenerations: number;
  };
  presets: VoicePreset[];
  generations: VoiceGeneration[];
};

type VoiceGenerationReport = {
  generation: {
    id: string;
    title: string;
    status: string;
    language: string;
    cleanupMode: string;
    presetId: string | null;
    durationSeconds: number;
  };
  totals: {
    words: number;
    shortcutsApplied: number;
    hasPrompt: boolean;
    hasOutput: boolean;
  };
  preview: string;
};

type VoiceReadiness = {
  generation: {
    id: string;
    title: string;
    status: string;
    language: string;
    cleanupMode: string;
    presetId: string | null;
    presetName: string | null;
    durationSeconds: number;
  };
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  metrics: {
    hasDraftInput: boolean;
    hasOutput: boolean;
    wordCount: number;
    shortcutCount: number;
  };
};

type VoiceOpsQueue = {
  summary: {
    total: number;
    critical: number;
    high: number;
    medium: number;
  };
  items: Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
    reasons: string[];
    recommendedAction: string;
    language: string;
    presetName: string | null;
    updatedAt: string;
  }>;
};

const starterShortcuts = `stepup gst => StepUp GST
stepup desk => StepUp Desk
stepup automate => StepUp Automate`;

const stackNotes = [
  "Open-source ASR and TTS model orchestration",
  "Voice-safe prompt templating and glossary controls",
  "Workspace routing into Desk, Docs, Projects, and Automate",
  "Future voice-clone governance, approvals, and audit trails"
];

function parseShortcuts(input: string) {
  return input
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [from, to] = line.split("=>").map((part) => part.trim());
      return from && to ? { from, to } : null;
    })
    .filter((value): value is { from: string; to: string } => Boolean(value));
}

function normalizeTranscript(text: string, mode: string, replacements: Array<{ from: string; to: string }>) {
  let next = text
    .replace(/\b(uh|um|hmm|like)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  for (const replacement of replacements) {
    const pattern = new RegExp(replacement.from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    next = next.replace(pattern, replacement.to);
  }

  if (!next) {
    return "";
  }

  next = next.charAt(0).toUpperCase() + next.slice(1);
  if (!/[.!?]$/.test(next)) {
    next += ".";
  }

  if (mode === "executive") {
    next = next.replace(/\bi need\b/gi, "Please").replace(/\bcan you\b/gi, "Please");
  }

  if (mode === "support") {
    next = `Customer-ready note: ${next}`;
  }

  if (mode === "narration") {
    next = `Narration script: ${next}`;
  }

  if (mode === "notes") {
    next = next
      .split(/(?<=[.!?])\s+/)
      .filter(Boolean)
      .map((sentence) => `- ${sentence.trim()}`)
      .join("\n");
  }

  return next;
}

function formatDuration(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export default function WorkspaceVoicePage() {
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const [supported, setSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [language, setLanguage] = useState("en-IN");
  const [mode, setMode] = useState("clean");
  const [interim, setInterim] = useState("");
  const [rawTranscript, setRawTranscript] = useState("");
  const [shortcuts, setShortcuts] = useState(starterShortcuts);
  const [selectedPresetId, setSelectedPresetId] = useState("");
  const [voicePrompt, setVoicePrompt] = useState("Read this as a concise founder update with clear pauses and executive emphasis.");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<VoiceOverview | null>(null);
  const [activeGenerationId, setActiveGenerationId] = useState("");
  const [report, setReport] = useState<VoiceGenerationReport | null>(null);
  const [readiness, setReadiness] = useState<VoiceReadiness | null>(null);
  const [opsQueue, setOpsQueue] = useState<VoiceOpsQueue | null>(null);

  const selectedPreset = useMemo(
    () => overview?.presets.find((preset) => preset.id === selectedPresetId) ?? overview?.presets[0] ?? null,
    [overview?.presets, selectedPresetId]
  );

  const activeGeneration = useMemo(
    () =>
      overview?.generations.find((generation) => generation.id === activeGenerationId) ??
      overview?.generations[0] ??
      null,
    [activeGenerationId, overview?.generations]
  );

  const polishedTranscript = useMemo(
    () => normalizeTranscript(rawTranscript, mode, parseShortcuts(shortcuts)),
    [mode, rawTranscript, shortcuts]
  );

  async function loadData() {
    const token = getAuthToken();
    if (!token) {
      setError("Sign in first to open StepUp Voice.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [result, queue] = await Promise.all([
        authorizedRequest<VoiceOverview>("/api/v1/voice/overview", token),
        authorizedRequest<VoiceOpsQueue>("/api/v1/voice/ops-queue", token)
      ]);
      setOverview(result);
      setOpsQueue(queue);
      setSelectedPresetId((current) =>
        result.presets.some((preset) => preset.id === current) ? current : result.presets[0]?.id ?? ""
      );
      setActiveGenerationId((current) =>
        result.generations.some((generation) => generation.id === current)
          ? current
          : result.generations[0]?.id ?? ""
      );
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load StepUp Voice.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeGeneration) {
      setReport(null);
      setReadiness(null);
      return;
    }

    void Promise.all([
      authorizedRequest<VoiceGenerationReport>(
        `/api/v1/voice/generations/${activeGeneration.id}/report`,
        token
      ),
      authorizedRequest<VoiceReadiness>(
        `/api/v1/voice/generations/${activeGeneration.id}/readiness`,
        token
      )
    ])
      .then(([nextReport, nextReadiness]) => {
        setReport(nextReport);
        setReadiness(nextReadiness);
      })
      .catch(() => {
        setReport(null);
        setReadiness(null);
      });
  }, [activeGeneration?.id]);

  useEffect(() => {
    const SpeechRecognitionImpl =
      typeof window !== "undefined"
        ? window.SpeechRecognition ?? window.webkitSpeechRecognition
        : undefined;

    if (!SpeechRecognitionImpl) {
      setSupported(false);
      return;
    }

    const recognition = new SpeechRecognitionImpl();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = language;

    recognition.onresult = (event) => {
      let finalChunk = "";
      let interimChunk = "";
      const startIndex = event.resultIndex ?? 0;

      for (let index = startIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const transcript = result[0]?.transcript ?? "";

        if (result.isFinal) {
          finalChunk += ` ${transcript}`;
        } else {
          interimChunk += ` ${transcript}`;
        }
      }

      if (finalChunk.trim()) {
        setRawTranscript((current) => `${current} ${finalChunk}`.replace(/\s+/g, " ").trim());
      }

      setInterim(interimChunk.trim());
    };

    recognition.onerror = (event) => {
      setMessage(
        event.error
          ? `Voice capture issue: ${event.error}. Check microphone access and try again.`
          : "Voice capture stopped unexpectedly."
      );
      setIsListening(false);
      setIsBusy(false);
      setInterim("");
    };

    recognition.onend = () => {
      setIsListening(false);
      setIsBusy(false);
      setInterim("");
    };

    recognitionRef.current = recognition;
    setSupported(true);

    return () => {
      try {
        recognition.stop();
      } catch {
        // Ignore teardown errors if capture is already closed.
      }
      recognitionRef.current = null;
    };
  }, [language]);

  async function handleToggleListening() {
    if (!recognitionRef.current || !supported || isBusy) {
      if (!supported) {
        setMessage("Speech recognition is not available in this browser.");
      }
      return;
    }

    setIsBusy(true);

    try {
      if (isListening) {
        recognitionRef.current.stop();
        setMessage("Stopping voice capture...");
      } else {
        recognitionRef.current.lang = language;
        recognitionRef.current.start();
        setIsListening(true);
        setIsBusy(false);
        setMessage("Listening. Speak naturally and StepUp Voice will keep shaping the draft.");
      }
    } catch (captureError) {
      setMessage(captureError instanceof Error ? captureError.message : "Unable to start voice capture.");
      setIsListening(false);
      setInterim("");
      setIsBusy(false);
    }
  }

  function handleClear() {
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors during clear.
      }
    }

    setRawTranscript("");
    setInterim("");
    setIsListening(false);
    setIsBusy(false);
    setMessage("Voice workspace reset.");
  }

  async function handleCopyTranscript() {
    const output = polishedTranscript || rawTranscript;

    if (!output) {
      setMessage("Start dictation first, then copy the result.");
      return;
    }

    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      setMessage("Clipboard access is unavailable in this browser.");
      return;
    }

    try {
      await navigator.clipboard.writeText(output);
      setMessage("Copied the current StepUp Voice output to clipboard.");
    } catch {
      setMessage("Clipboard access was blocked.");
    }
  }

  async function handleCreatePreset(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Saving preset...");
    try {
      await authorizedRequest("/api/v1/voice/presets", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          accent: String(formData.get("accent") ?? "").trim(),
          useCase: String(formData.get("useCase") ?? "").trim(),
          tone: String(formData.get("tone") ?? "").trim(),
          status: "ACTIVE"
        })
      });
      setMessage("Preset created.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to create preset.");
    }
  }

  async function handleCreateGeneration() {
    const token = getAuthToken();
    if (!token) return;

    const title = polishedTranscript
      ? polishedTranscript.slice(0, 60)
      : rawTranscript
        ? rawTranscript.slice(0, 60)
        : voicePrompt.slice(0, 60);

    setMessage("Saving voice generation...");
    try {
      await authorizedRequest("/api/v1/voice/generations", token, {
        method: "POST",
        body: JSON.stringify({
          title: title || "Untitled voice generation",
          sourceTranscript: rawTranscript || undefined,
          polishedTranscript: polishedTranscript || undefined,
          generationPrompt: voicePrompt || undefined,
          language,
          cleanupMode: mode,
          presetId: selectedPreset?.id,
          presetName: selectedPreset?.name,
          status: rawTranscript || polishedTranscript ? "QUEUED" : "DRAFT",
          durationSeconds: 0,
          outputText: polishedTranscript || undefined,
          shortcutsJson: parseShortcuts(shortcuts)
        })
      });
      setMessage("Voice generation saved.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to save voice generation.");
    }
  }

  async function handleUpdateGenerationStatus(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeGeneration) return;

    setMessage("Updating generation status...");
    try {
      await authorizedRequest(`/api/v1/voice/generations/${activeGeneration.id}/status`, token, {
        method: "POST",
        body: JSON.stringify({
          status: String(formData.get("statusAction") ?? activeGeneration.status),
          durationSeconds: Number(formData.get("durationSeconds") ?? activeGeneration.durationSeconds),
          outputText: String(formData.get("outputText") ?? activeGeneration.outputText ?? "").trim() || undefined
        })
      });
      setMessage("Generation status updated.");
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update generation status.");
    }
  }

  async function handleQuickStatusUpdate(status: string) {
    const token = getAuthToken();
    if (!token || !activeGeneration) return;

    setMessage(`Updating generation to ${status}...`);
    try {
      await authorizedRequest(`/api/v1/voice/generations/${activeGeneration.id}/status`, token, {
        method: "POST",
        body: JSON.stringify({
          status,
          durationSeconds: activeGeneration.durationSeconds,
          outputText: activeGeneration.outputText ?? activeGeneration.polishedTranscript ?? undefined
        })
      });
      setMessage(`Generation moved to ${status}.`);
      await loadData();
    } catch (requestError) {
      setMessage(requestError instanceof Error ? requestError.message : "Unable to update generation status.");
    }
  }

  async function handleExportGeneration(format: "txt" | "json") {
    const token = getAuthToken();
    if (!token || !activeGeneration) return;
    setMessage("Preparing voice export...");
    const response = await fetch(
      `${apiBase}/api/v1/voice/generations/${activeGeneration.id}/export?format=${format}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!response.ok) {
      setMessage("Unable to export voice generation.");
      return;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `stepup-voice-${activeGeneration.id}.${format}`;
    anchor.click();
    URL.revokeObjectURL(url);
    setMessage("Voice export downloaded.");
  }

  async function handleDuplicateGeneration() {
    const token = getAuthToken();
    if (!token || !activeGeneration) return;
    setMessage("Duplicating generation...");
    await authorizedRequest(`/api/v1/voice/generations/${activeGeneration.id}/duplicate`, token, {
      method: "POST"
    });
    setMessage("Voice generation duplicated.");
    await loadData();
  }

  async function handleDeleteGeneration() {
    const token = getAuthToken();
    if (!token || !activeGeneration) return;
    setMessage("Deleting generation...");
    await authorizedRequest(`/api/v1/voice/generations/${activeGeneration.id}`, token, {
      method: "DELETE"
    });
    setMessage("Voice generation deleted.");
    await loadData();
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Voice</div>
          <h1>Open voice workflows for dictation, generation, and reusable speech inside StepUp.</h1>
          <p>
            StepUp Voice now stores tenant-scoped presets and generation jobs instead of remaining a static shell. Capture
            speech, clean it for work, and stage reusable TTS-ready jobs inside the workspace.
          </p>
          <p className="muted">
            This is still a local-first foundation slice. The browser speech capture remains client-side, while StepUp now
            persists presets, generation jobs, and workflow metadata for later provider and model orchestration.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">
              Workspace
            </Link>
            <Link className="button button-secondary" href="/workspace/music">
              Open StepUp Music
            </Link>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void handleCopyTranscript()}
              disabled={!rawTranscript && !polishedTranscript}
            >
              Copy output
            </button>
            <button className="button button-secondary" type="button" onClick={() => void handleCreateGeneration()}>
              Save generation
            </button>
          </div>
        </div>
      </section>

      <section className="section workspace-grid voice-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Capture</div>
          <h2>Realtime dictation workspace</h2>
          <div className="workspace-metrics">
            <div>
              <strong>Status</strong>
              <p>{supported ? (isBusy ? "Updating" : isListening ? "Listening" : "Ready") : "Unsupported"}</p>
            </div>
            <div>
              <strong>Mode</strong>
              <p>{mode}</p>
            </div>
            <div>
              <strong>Generations</strong>
              <p>{overview?.metrics.totalGenerations ?? 0}</p>
            </div>
            <div>
              <strong>Ready</strong>
              <p>{overview?.metrics.readyGenerations ?? 0}</p>
            </div>
          </div>
          <form className="auth-form workspace-form">
            <label className="field">
              <span>Input language</span>
              <select value={language} onChange={(event) => setLanguage(event.target.value)}>
                <option value="en-IN">English (India)</option>
                <option value="en-US">English (US)</option>
                <option value="hi-IN">Hindi (India)</option>
              </select>
            </label>
            <label className="field">
              <span>Cleanup mode</span>
              <select value={mode} onChange={(event) => setMode(event.target.value)}>
                <option value="clean">Clean transcript</option>
                <option value="executive">Executive message</option>
                <option value="support">Support reply</option>
                <option value="narration">Narration script</option>
                <option value="notes">Meeting notes</option>
              </select>
            </label>
            <div className="hero-actions">
              <button
                className="button button-primary"
                type="button"
                onClick={() => void handleToggleListening()}
                disabled={!supported || isBusy}
                aria-pressed={isListening}
              >
                {isListening ? "Stop listening" : "Start dictation"}
              </button>
              <button className="button button-secondary" type="button" onClick={handleClear}>
                Clear
              </button>
            </div>
          </form>
          {message ? (
            <p className="muted" role="status" aria-live="polite">
              {message}
            </p>
          ) : null}
          {error ? <p className="form-error">{error}</p> : null}
          {!supported ? (
            <p className="form-error">
              This browser does not expose the Web Speech API. Chrome or Edge on a secure origin will work best for this slice.
            </p>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Voice library</div>
          <h2>Presets and generation controls</h2>
          <form className="auth-form workspace-form">
            <label className="field">
              <span>Voice preset</span>
              <select value={selectedPresetId} onChange={(event) => setSelectedPresetId(event.target.value)}>
                {(overview?.presets ?? []).map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Speech-generation prompt</span>
              <textarea
                rows={5}
                value={voicePrompt}
                onChange={(event) => setVoicePrompt(event.target.value)}
              />
            </label>
          </form>
          {selectedPreset ? (
            <div className="stack-list">
              <div className="stack-item">
                <strong>{selectedPreset.name}</strong>
                <p>{selectedPreset.accent} | {selectedPreset.useCase}</p>
                <p>Tone target: {selectedPreset.tone}</p>
              </div>
            </div>
          ) : (
            <p className="muted">{loading ? "Loading presets..." : "No presets yet."}</p>
          )}

          <form className="auth-form workspace-form" action={(fd) => void handleCreatePreset(fd)}>
            <label className="field">
              <span>New preset name</span>
              <input name="name" placeholder="Collections Voice" required />
            </label>
            <label className="field">
              <span>Accent</span>
              <input name="accent" placeholder="Indian English" required />
            </label>
            <label className="field">
              <span>Use case</span>
              <input name="useCase" placeholder="Payments follow-up" required />
            </label>
            <label className="field">
              <span>Tone</span>
              <input name="tone" placeholder="Firm and calm" required />
            </label>
            <button className="button button-secondary" type="submit">
              Create preset
            </button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Draft studio</div>
          <h2>Transcript, polished copy, and TTS-ready script</h2>
          <div className="voice-output-grid">
            <div className="voice-output-card">
              <strong>Live transcript</strong>
              <div className="voice-transcript" aria-live="polite">
                <p>{rawTranscript || "Your spoken transcript will appear here."}</p>
                {interim ? <p className="muted">Listening now: {interim}</p> : null}
              </div>
            </div>
            <div className="voice-output-card">
              <strong>Polished result</strong>
              <div className="voice-transcript">
                <pre>{polishedTranscript || "Choose a cleanup mode to generate a polished draft."}</pre>
              </div>
            </div>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Dictionary</div>
          <h2>Terminology replacements</h2>
          <label className="field">
            <span>One rule per line: `spoken =&gt; replacement`</span>
            <textarea rows={9} value={shortcuts} onChange={(event) => setShortcuts(event.target.value)} />
          </label>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Generation queue</div>
          <h2>Speech jobs</h2>
          {opsQueue ? (
            <div className="workspace-metrics">
              <div><strong>Ops items</strong><p>{opsQueue.summary.total}</p></div>
              <div><strong>Critical</strong><p>{opsQueue.summary.critical}</p></div>
              <div><strong>High</strong><p>{opsQueue.summary.high}</p></div>
              <div><strong>Medium</strong><p>{opsQueue.summary.medium}</p></div>
            </div>
          ) : null}
          <div className="workspace-list">
            {overview?.generations.length ? overview.generations.map((job) => (
              <button
                key={job.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeGeneration?.id === job.id ? " is-active" : ""}`}
                onClick={() => setActiveGenerationId(job.id)}
              >
                <div>
                  <strong>{job.title}</strong>
                  <p>{job.presetName ?? "Custom"} | {formatDuration(job.durationSeconds)}</p>
                </div>
                <span>{job.status}</span>
              </button>
            )) : <p className="muted">{loading ? "Loading generations..." : "No speech jobs yet."}</p>}
          </div>

          {activeGeneration ? (
            <>
              {report ? (
                <div className="workspace-metrics">
                  <div><strong>Words</strong><p>{report.totals.words}</p></div>
                  <div><strong>Shortcuts</strong><p>{report.totals.shortcutsApplied}</p></div>
                  <div><strong>Prompt</strong><p>{report.totals.hasPrompt ? "Yes" : "No"}</p></div>
                  <div><strong>Output</strong><p>{report.totals.hasOutput ? "Ready" : "Draft"}</p></div>
                </div>
              ) : null}
              {readiness ? (
                <div className="stack-list">
                  <div className="stack-item">
                    <strong>
                      {readiness.blockers.length > 0
                        ? "Voice readiness blocked"
                        : readiness.warnings.length > 0
                          ? "Voice readiness needs review"
                          : "Voice generation ready"}
                    </strong>
                    <p>
                      Recommended action: {readiness.recommendedAction.replace(/_/g, " ")} | Preset:{" "}
                      {readiness.generation.presetName ?? "Custom"}
                    </p>
                    <p>
                      Words: {readiness.metrics.wordCount} | Shortcuts: {readiness.metrics.shortcutCount} | Draft input:{" "}
                      {readiness.metrics.hasDraftInput ? "Yes" : "No"}
                    </p>
                  </div>
                  {readiness.blockers.map((blocker) => (
                    <div className="stack-item" key={`blocker-${blocker}`}>
                      <strong>Blocker</strong>
                      <p>{blocker}</p>
                    </div>
                  ))}
                  {readiness.warnings.map((warning) => (
                    <div className="stack-item" key={`warning-${warning}`}>
                      <strong>Warning</strong>
                      <p>{warning}</p>
                    </div>
                  ))}
                </div>
              ) : null}
              <form className="auth-form workspace-form" action={(fd) => void handleUpdateGenerationStatus(fd)}>
                <label className="field">
                  <span>Status</span>
                  <input name="statusAction" defaultValue={activeGeneration.status} />
                </label>
                <label className="field">
                  <span>Duration seconds</span>
                  <input name="durationSeconds" type="number" min="0" defaultValue={activeGeneration.durationSeconds} />
                </label>
                <label className="field">
                  <span>Output text</span>
                  <textarea name="outputText" rows={4} defaultValue={activeGeneration.outputText ?? ""} />
                </label>
                <div className="hero-actions">
                  <button className="button button-secondary" type="submit">
                    Update generation
                  </button>
                  <button className="button button-secondary" type="button" onClick={() => void handleQuickStatusUpdate("QUEUED")}>
                    Queue
                  </button>
                  <button className="button button-secondary" type="button" onClick={() => void handleQuickStatusUpdate("RENDERING")}>
                    Start render
                  </button>
                  <button className="button button-secondary" type="button" onClick={() => void handleQuickStatusUpdate("READY")}>
                    Mark ready
                  </button>
                  <button className="button button-secondary" type="button" onClick={() => void handleExportGeneration("txt")}>
                    Export TXT
                  </button>
                  <button className="button button-secondary" type="button" onClick={() => void handleExportGeneration("json")}>
                    Export JSON
                  </button>
                  <button className="button button-secondary" type="button" onClick={() => void handleDuplicateGeneration()}>
                    Duplicate
                  </button>
                  <button className="button button-secondary" type="button" onClick={() => void handleDeleteGeneration()}>
                    Delete
                  </button>
                </div>
              </form>
            </>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Voice ops</div>
          <h2>Operator queue for broken, failed, and under-prepared speech jobs</h2>
          <div className="workspace-list">
            {opsQueue?.items.length ? (
              opsQueue.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeGeneration?.id === item.id ? " is-active" : ""}`}
                  onClick={() => setActiveGenerationId(item.id)}
                >
                  <div>
                    <strong>{item.title}</strong>
                    <p>
                      {item.priority.toUpperCase()} | {item.status} | {item.presetName ?? "Custom"} | {item.language}
                    </p>
                    <p>{item.reasons[0]}</p>
                  </div>
                  <span>{item.recommendedAction.replace(/_/g, " ")}</span>
                </button>
              ))
            ) : (
              <p className="muted">{loading ? "Loading voice ops queue..." : "Voice queue is healthy right now."}</p>
            )}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Platform direction</div>
          <h2>How StepUp Voice fits the suite</h2>
          <div className="workspace-list voice-stack-list">
            {stackNotes.map((note) => (
              <div className="workspace-list-item" key={note}>
                <div>
                  <strong>{note}</strong>
                  <p>Foundation framing for the broader StepUp voice stack.</p>
                </div>
              </div>
            ))}
          </div>
          <div className="hero-actions">
            <Link className="button button-secondary" href="/workspace/documents">
              Send to Documents
            </Link>
            <Link className="button button-secondary" href="/workspace/music">
              Open Music
            </Link>
            <Link className="button button-secondary" href="/workspace/desk">
              Use in Desk
            </Link>
            <Link className="button button-secondary" href="/workspace/automate">
              Open Automate
            </Link>
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
