"use client";

import DOMPurify from "isomorphic-dompurify";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { RichTextEditor } from "../../../components/rich-text-editor";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type Slide = {
  id: string;
  title: string;
  body: string;
  layout: string;
  notes?: string | null;
  sortOrder?: number;
};

type Deck = {
  id: string;
  title: string;
  description?: string | null;
  theme: string;
  status: string;
  slides: Slide[];
  updatedAt?: string;
};

type DeckTemplate = {
  id: string;
  name: string;
  theme: string;
  slides: Array<{
    title: string;
    layout: string;
    body: string;
    notes?: string;
  }>;
};

type DeckReadiness = {
  isReady: boolean;
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  deck: {
    id: string;
    title: string;
    status: string;
    slideCount: number;
    emptySlideCount: number;
    noteCoverageCount: number;
    duplicateOrderCount: number;
    daysSinceUpdate: number;
  };
};

type ShowOpsQueue = {
  items: Array<{
    id: string;
    title: string;
    priority: "critical" | "high" | "medium";
    reasons: string[];
    recommendedAction: string;
    updatedAt: string;
    blockerCount: number;
    warningCount: number;
    status: string;
  }>;
  counts: {
    critical: number;
    high: number;
    medium: number;
  };
};

export default function WorkspaceShowPage() {
  const [decks, setDecks] = useState<Deck[]>([]);
  const [activeDeckId, setActiveDeckId] = useState("");
  const [activeSlideId, setActiveSlideId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [templates, setTemplates] = useState<DeckTemplate[]>([]);
  const [readiness, setReadiness] = useState<DeckReadiness | null>(null);
  const [opsQueue, setOpsQueue] = useState<ShowOpsQueue | null>(null);

  const activeDeck = useMemo(
    () => decks.find((deck) => deck.id === activeDeckId) ?? decks[0] ?? null,
    [decks, activeDeckId],
  );

  const activeSlide = useMemo(
    () =>
      activeDeck?.slides.find((slide) => slide.id === activeSlideId) ??
      activeDeck?.slides[0] ??
      null,
    [activeDeck, activeSlideId],
  );

  async function load() {
    const token = getAuthToken();
    if (!token) return;
    const [result, templateResult, opsQueueResult] = await Promise.all([
      authorizedRequest<Deck[]>("/api/v1/show/decks", token),
      authorizedRequest<DeckTemplate[]>("/api/v1/show/templates", token),
      authorizedRequest<ShowOpsQueue>("/api/v1/show/ops-queue", token),
    ]);
    setDecks(result);
    setTemplates(templateResult);
    setOpsQueue(opsQueueResult);
    if (!activeDeckId && result[0]?.id) {
      setActiveDeckId(result[0].id);
      setActiveSlideId(result[0].slides[0]?.id ?? "");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    async function loadReadiness(deckId: string) {
      const token = getAuthToken();
      if (!token) return;
      const response = await authorizedRequest<DeckReadiness>(
        `/api/v1/show/decks/${deckId}/readiness`,
        token,
      );
      setReadiness(response);
    }

    if (activeDeck?.id) {
      void loadReadiness(activeDeck.id);
    } else {
      setReadiness(null);
    }
  }, [activeDeck?.id]);

  async function handleCreateDeck(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating deck...");
    await authorizedRequest("/api/v1/show/decks", token, {
      method: "POST",
      body: JSON.stringify({
        title: String(formData.get("title") ?? "").trim(),
        description:
          String(formData.get("description") ?? "").trim() || undefined,
        theme: String(formData.get("theme") ?? "StepUp").trim(),
      }),
    });
    setMessage("Deck created.");
    await load();
  }

  async function handleUpdateDeck(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeDeck) return;
    setMessage("Updating deck...");
    await authorizedRequest(`/api/v1/show/decks/${activeDeck.id}`, token, {
      method: "PUT",
      body: JSON.stringify({
        title: String(formData.get("title") ?? activeDeck.title).trim(),
        description: String(formData.get("description") ?? "").trim() || null,
        theme: String(formData.get("theme") ?? activeDeck.theme).trim(),
        status: String(formData.get("status") ?? activeDeck.status),
      }),
    });
    setMessage("Deck updated.");
    await load();
  }

  async function handleAddSlide(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeDeck) return;
    setMessage("Adding slide...");
    await authorizedRequest("/api/v1/show/slides", token, {
      method: "POST",
      body: JSON.stringify({
        deckId: activeDeck.id,
        title: String(formData.get("title") ?? "").trim(),
        body: String(formData.get("body") ?? "").trim(),
        layout: String(formData.get("layout") ?? "TITLE_BODY").trim(),
        notes: String(formData.get("notes") ?? "").trim() || undefined,
      }),
    });
    setMessage("Slide added.");
    await load();
  }

  async function handleUpdateSlide(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeSlide) return;
    setMessage("Updating slide...");
    await authorizedRequest(`/api/v1/show/slides/${activeSlide.id}`, token, {
      method: "PUT",
      body: JSON.stringify({
        title: String(formData.get("title") ?? activeSlide.title).trim(),
        body: String(formData.get("body") ?? activeSlide.body).trim(),
        layout: String(formData.get("layout") ?? activeSlide.layout).trim(),
        notes: String(formData.get("notes") ?? "").trim() || null,
      }),
    });
    setMessage("Slide updated.");
    await load();
  }

  async function moveSlide(direction: -1 | 1) {
    const token = getAuthToken();
    if (!token || !activeDeck || !activeSlide) return;
    const index = activeDeck.slides.findIndex(
      (slide) => slide.id === activeSlide.id,
    );
    const target = activeDeck.slides[index + direction];
    if (!target) return;

    setMessage("Reordering slide...");
    await Promise.all([
      authorizedRequest(`/api/v1/show/slides/${activeSlide.id}`, token, {
        method: "PUT",
        body: JSON.stringify({ sortOrder: target.sortOrder ?? 0 }),
      }),
      authorizedRequest(`/api/v1/show/slides/${target.id}`, token, {
        method: "PUT",
        body: JSON.stringify({ sortOrder: activeSlide.sortOrder ?? 0 }),
      }),
    ]);
    setMessage("Slides reordered.");
    await load();
  }

  async function createFromTemplate(template: DeckTemplate) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating deck from template...");
    const deck = await authorizedRequest<Deck>("/api/v1/show/decks", token, {
      method: "POST",
      body: JSON.stringify({
        title: template.name,
        description: `${template.name} template deck`,
        theme: template.theme,
      }),
    });
    await Promise.all(
      template.slides.map((slide) =>
        authorizedRequest("/api/v1/show/slides", token, {
          method: "POST",
          body: JSON.stringify({
            deckId: deck.id,
            title: slide.title,
            body: slide.body,
            layout: slide.layout,
            notes: slide.notes,
          }),
        }),
      ),
    );
    setMessage("Template deck created.");
    await load();
  }

  async function handleExport(format: "html" | "txt" | "json") {
    const token = getAuthToken();
    if (!token || !activeDeck) return;
    setMessage(`Exporting ${format.toUpperCase()}...`);
    const response = await fetch(
      `/api/v1/show/decks/${activeDeck.id}/export?format=${format}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      setMessage(payload.message ?? `Unable to export ${format}.`);
      return;
    }
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${activeDeck.title}.${format}`;
    anchor.click();
    window.URL.revokeObjectURL(url);
    setMessage(`${format.toUpperCase()} export downloaded.`);
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Show</div>
          <h1>
            Build presentation decks with editable slides and live stage
            preview.
          </h1>
          <p>
            Show now supports deck editing, slide editing, slide ordering, and a
            presenter-style preview panel so it behaves like a real presentation
            workspace.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/writer">
              Open Writer
            </Link>
            <Link className="button button-secondary" href="/workspace">
              Workspace
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">New deck</div>
          <h2>Create presentation</h2>
          <form
            className="auth-form workspace-form"
            action={(fd) => void handleCreateDeck(fd)}
          >
            <label className="field">
              <span>Title</span>
              <input name="title" placeholder="Investor Pitch" required />
            </label>
            <label className="field">
              <span>Description</span>
              <textarea
                name="description"
                rows={3}
                placeholder="Board and investor storytelling deck."
              />
            </label>
            <label className="field">
              <span>Theme</span>
              <input name="theme" placeholder="StepUp" />
            </label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-primary" type="submit">
              Create deck
            </button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Decks</div>
          <h2>Presentation library</h2>
          <div className="workspace-metrics">
            <div>
              <strong>Critical ops</strong>
              <p>{opsQueue?.counts.critical ?? 0}</p>
            </div>
            <div>
              <strong>High ops</strong>
              <p>{opsQueue?.counts.high ?? 0}</p>
            </div>
            <div>
              <strong>Medium ops</strong>
              <p>{opsQueue?.counts.medium ?? 0}</p>
            </div>
          </div>
          <div className="workspace-list" style={{ marginBottom: "1rem" }}>
            {templates.map((template) => (
              <div key={template.id} className="workspace-list-item">
                <div>
                  <strong>{template.name}</strong>
                  <p>
                    {template.theme} | {template.slides.length} starter slides
                  </p>
                </div>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void createFromTemplate(template)}
                >
                  Use template
                </button>
              </div>
            ))}
          </div>
          <div className="workspace-list">
            {decks.length ? (
              decks.map((deck) => (
                <button
                  key={deck.id}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeDeck?.id === deck.id ? " is-active" : ""}`}
                  onClick={() => {
                    setActiveDeckId(deck.id);
                    setActiveSlideId(deck.slides[0]?.id ?? "");
                  }}
                >
                  <div>
                    <strong>{deck.title}</strong>
                    <p>
                      {deck.theme} | {deck.slides.length} slides
                    </p>
                  </div>
                  <span>{deck.status}</span>
                </button>
              ))
            ) : (
              <p className="muted">No decks yet.</p>
            )}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="invoice-section-head">
            <div>
              <div className="eyebrow">Deck editor</div>
              <h2>{activeDeck?.title ?? "Choose a deck"}</h2>
            </div>
            {activeDeck ? (
              <form
                className="hero-actions"
                action={(fd) => void handleUpdateDeck(fd)}
              >
                <input name="title" defaultValue={activeDeck.title} />
                <input
                  name="description"
                  defaultValue={activeDeck.description ?? ""}
                  placeholder="Deck description"
                />
                <input name="theme" defaultValue={activeDeck.theme} />
                <select name="status" defaultValue={activeDeck.status}>
                  <option value="DRAFT">Draft</option>
                  <option value="REVIEW">Review</option>
                  <option value="PUBLISHED">Published</option>
                </select>
                <button className="button button-secondary" type="submit">
                  Save deck
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void handleExport("html")}
                >
                  Export HTML
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void handleExport("txt")}
                >
                  Export TXT
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void handleExport("json")}
                >
                  Export JSON
                </button>
              </form>
            ) : null}
          </div>

          {activeDeck ? (
            <div className="workspace-grid">
              <div className="panel auth-card">
                <div className="eyebrow">Slides</div>
                <div className="workspace-metrics">
                  <div>
                    <strong>Slides</strong>
                    <p>
                      {readiness?.deck.slideCount ?? activeDeck.slides.length}
                    </p>
                  </div>
                  <div>
                    <strong>Empty slides</strong>
                    <p>{readiness?.deck.emptySlideCount ?? 0}</p>
                  </div>
                  <div>
                    <strong>Notes covered</strong>
                    <p>{readiness?.deck.noteCoverageCount ?? 0}</p>
                  </div>
                  <div>
                    <strong>Days stale</strong>
                    <p>{readiness?.deck.daysSinceUpdate ?? 0}</p>
                  </div>
                </div>
                <div className="panel" style={{ marginBottom: "1rem" }}>
                  <div className="eyebrow">Readiness</div>
                  <h3>
                    {readiness?.isReady ? "Deck ready" : "Deck needs attention"}
                  </h3>
                  <p>
                    Recommended action:{" "}
                    <strong>{readiness?.recommendedAction ?? "monitor"}</strong>
                  </p>
                  {readiness?.blockers.length ? (
                    <div className="stack-list">
                      {readiness.blockers.map((item) => (
                        <div className="stack-item" key={item}>
                          <strong>Blocker</strong>
                          <p>{item}</p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {readiness?.warnings.length ? (
                    <div className="stack-list">
                      {readiness.warnings.map((item) => (
                        <div className="stack-item" key={item}>
                          <strong>Warning</strong>
                          <p>{item}</p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
                <div className="workspace-list">
                  {activeDeck.slides.map((slide, index) => (
                    <button
                      key={slide.id}
                      type="button"
                      className={`workspace-list-item workspace-list-button${activeSlide?.id === slide.id ? " is-active" : ""}`}
                      onClick={() => setActiveSlideId(slide.id)}
                    >
                      <div>
                        <strong>
                          {index + 1}. {slide.title}
                        </strong>
                        <p>{slide.layout}</p>
                      </div>
                    </button>
                  ))}
                </div>

                <form
                  className="auth-form workspace-form"
                  action={(fd) => void handleAddSlide(fd)}
                >
                  <label className="field">
                    <span>Slide title</span>
                    <input name="title" placeholder="Problem" required />
                  </label>
                  <label className="field">
                    <span>Layout</span>
                    <input name="layout" defaultValue="TITLE_BODY" />
                  </label>
                  <div className="field">
                    <span>Body</span>
                    <RichTextEditor
                      name="body"
                      placeholder="The market is fragmented and teams use too many tools."
                      minHeight={180}
                    />
                  </div>
                  <label className="field">
                    <span>Notes</span>
                    <textarea
                      name="notes"
                      rows={2}
                      placeholder="Presenter notes"
                    />
                  </label>
                  <button className="button button-secondary" type="submit">
                    Add slide
                  </button>
                </form>

                <div className="panel" style={{ marginTop: "1rem" }}>
                  <div className="eyebrow">Ops queue</div>
                  <h3>Decks needing attention</h3>
                  <div className="workspace-list">
                    {opsQueue?.items.length ? (
                      opsQueue.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={`workspace-list-item workspace-list-button${activeDeck.id === item.id ? " is-active" : ""}`}
                          onClick={() => {
                            setActiveDeckId(item.id);
                            const targetDeck = decks.find(
                              (deck) => deck.id === item.id,
                            );
                            setActiveSlideId(targetDeck?.slides[0]?.id ?? "");
                          }}
                        >
                          <div>
                            <strong>{item.title}</strong>
                            <p>{item.reasons.join(" | ")}</p>
                            <p>
                              {item.blockerCount} blockers | {item.warningCount}{" "}
                              warnings | {item.recommendedAction}
                            </p>
                          </div>
                          <span>{item.priority}</span>
                        </button>
                      ))
                    ) : (
                      <p className="muted">No deck ops items right now.</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="panel auth-card">
                <div className="eyebrow">Stage preview</div>
                {activeSlide ? (
                  <>
                    <div className="show-stage">
                      <span className="chip">{activeSlide.layout}</span>
                      <h2>{activeSlide.title}</h2>
                      {/* Sanitize input to prevent XSS */}
                      <div
                        dangerouslySetInnerHTML={{
                          __html: DOMPurify.sanitize(
                            activeSlide.body ||
                              "<p>Add body content to this slide.</p>",
                          ),
                        }}
                      />
                    </div>
                    <div className="stack-item">
                      <strong>Presenter notes</strong>
                      <p>
                        {activeSlide.notes?.trim() ||
                          "No presenter notes added yet."}
                      </p>
                    </div>
                    <div className="hero-actions">
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() => void moveSlide(-1)}
                      >
                        Move left
                      </button>
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() => void moveSlide(1)}
                      >
                        Move right
                      </button>
                    </div>
                    <form
                      key={activeSlide.id}
                      className="auth-form workspace-form"
                      action={(fd) => void handleUpdateSlide(fd)}
                    >
                      <label className="field">
                        <span>Slide title</span>
                        <input
                          name="title"
                          defaultValue={activeSlide.title}
                          required
                        />
                      </label>
                      <label className="field">
                        <span>Layout</span>
                        <input
                          name="layout"
                          defaultValue={activeSlide.layout}
                        />
                      </label>
                      <div className="field">
                        <span>Body</span>
                        <RichTextEditor
                          name="body"
                          initialValue={activeSlide.body}
                          placeholder="Continue building this slide."
                          minHeight={220}
                        />
                      </div>
                      <label className="field">
                        <span>Notes</span>
                        <textarea
                          name="notes"
                          rows={3}
                          defaultValue={activeSlide.notes ?? ""}
                        />
                      </label>
                      <button className="button button-primary" type="submit">
                        Save slide
                      </button>
                    </form>
                  </>
                ) : (
                  <p className="muted">
                    Select a slide to preview and edit it.
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="muted">
              Choose a deck to edit slides and preview the presentation.
            </p>
          )}
        </article>
      </section>
    </SiteFrame>
  );
}
