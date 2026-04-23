"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type AtmaProfile = {
  preferredName: string | null;
  roleFocus: string | null;
  workStyle: string | null;
  responseStyle: string | null;
  companyMission: string | null;
  companyContext: string | null;
  personalContext: string | null;
  rememberedSummary: string | null;
  priorityThemes: string[] | null;
};

type AtmaMemory = {
  id: string;
  scope: string;
  source: string;
  title: string;
  content: string;
  updatedAt: string;
};

type AtmaKnowledgeItem = {
  id: string;
  title: string;
  content: string;
  sourceModule: string;
  isPinned: boolean;
  updatedAt: string;
};

type AtmaConversation = {
  id: string;
  title: string;
  lastMessageAt: string;
  messages: Array<{
    id: string;
    role: string;
    content: string;
  }>;
};

type AtmaHomePayload = {
  profile: AtmaProfile | null;
  memories: AtmaMemory[];
  knowledgeItems: AtmaKnowledgeItem[];
  conversations: AtmaConversation[];
  metrics: {
    profileCompleteness: number;
    pinnedKnowledge: number;
    sharedMemories: number;
  };
};

type AtmaChatResult = {
  conversationId: string;
  answer: string;
  suggestions: string[];
  grounding?: {
    memoriesUsed: Array<{
      id: string;
      title: string;
      scope: string;
    }>;
    knowledgeUsed: Array<{
      id: string;
      title: string;
      sourceModule: string;
    }>;
  };
};

type AtmaConversationReadiness = {
  conversation: {
    id: string;
    title: string;
    lastMessageAt: string;
  };
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  metrics: {
    messageCount: number;
    userMessages: number;
    assistantMessages: number;
    pinnedKnowledgeCount: number;
    recentSharedMemories: number;
    profileCompleteness: number;
  };
};

type AtmaOpsQueue = {
  summary: {
    total: number;
    critical: number;
    high: number;
    medium: number;
  };
  items: Array<{
    id: string;
    title: string;
    priority: string;
    reasons: string[];
    recommendedAction: string;
    lastMessageAt: string;
  }>;
};

export default function WorkspaceAtmaPage() {
  const [home, setHome] = useState<AtmaHomePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [chatPrompt, setChatPrompt] = useState("");
  const [chatAnswer, setChatAnswer] = useState<string | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [opsQueue, setOpsQueue] = useState<AtmaOpsQueue | null>(null);
  const [readiness, setReadiness] = useState<AtmaConversationReadiness | null>(null);
  const [latestGrounding, setLatestGrounding] = useState<AtmaChatResult["grounding"] | null>(null);

  async function loadAtma() {
    const token = getAuthToken();

    if (!token) {
      setError("Sign in first to use ATMA.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [result, queue] = await Promise.all([
        authorizedRequest<AtmaHomePayload>("/api/v1/atma", token),
        authorizedRequest<AtmaOpsQueue>("/api/v1/atma/ops-queue", token)
      ]);
      setHome(result);
      setOpsQueue(queue);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load ATMA.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAtma();
  }, []);

  useEffect(() => {
    const token = getAuthToken();

    if (!token || !activeConversationId) {
      setReadiness(null);
      return;
    }

    void authorizedRequest<AtmaConversationReadiness>(
      `/api/v1/atma/conversations/${activeConversationId}/readiness`,
      token
    )
      .then(setReadiness)
      .catch(() => setReadiness(null));
  }, [activeConversationId]);

  async function handleProfileSave(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setStatusMessage("Sign in again to update ATMA profile.");
      return;
    }

    setStatusMessage("Saving ATMA profile...");

    try {
      await authorizedRequest("/api/v1/atma/profile", token, {
        method: "PUT",
        body: JSON.stringify({
          preferredName: String(formData.get("preferredName") ?? "").trim() || undefined,
          roleFocus: String(formData.get("roleFocus") ?? "").trim() || undefined,
          workStyle: String(formData.get("workStyle") ?? "").trim() || undefined,
          responseStyle: String(formData.get("responseStyle") ?? "").trim() || undefined,
          companyMission: String(formData.get("companyMission") ?? "").trim() || undefined,
          companyContext: String(formData.get("companyContext") ?? "").trim() || undefined,
          personalContext: String(formData.get("personalContext") ?? "").trim() || undefined,
          rememberedSummary: String(formData.get("rememberedSummary") ?? "").trim() || undefined,
          priorityThemes: String(formData.get("priorityThemes") ?? "")
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean)
        })
      });

      setStatusMessage("ATMA profile saved.");
      await loadAtma();
    } catch (requestError) {
      setStatusMessage(requestError instanceof Error ? requestError.message : "Unable to save ATMA profile.");
    }
  }

  async function handleMemoryCreate(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setStatusMessage("Sign in again to save memory.");
      return;
    }

    setStatusMessage("Saving memory...");

    try {
      await authorizedRequest("/api/v1/atma/memories", token, {
        method: "POST",
        body: JSON.stringify({
          scope: String(formData.get("scope") ?? "PERSONAL"),
          source: "MANUAL",
          title: String(formData.get("title") ?? "").trim(),
          content: String(formData.get("content") ?? "").trim(),
          tags: String(formData.get("tags") ?? "")
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean)
        })
      });

      setStatusMessage("Memory saved.");
      await loadAtma();
    } catch (requestError) {
      setStatusMessage(requestError instanceof Error ? requestError.message : "Unable to save memory.");
    }
  }

  async function handleKnowledgeCreate(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setStatusMessage("Sign in again to save knowledge.");
      return;
    }

    setStatusMessage("Saving company knowledge...");

    try {
      await authorizedRequest("/api/v1/atma/knowledge", token, {
        method: "POST",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          content: String(formData.get("content") ?? "").trim(),
          sourceModule: String(formData.get("sourceModule") ?? "").trim(),
          sourceRef: String(formData.get("sourceRef") ?? "").trim() || undefined,
          isPinned: String(formData.get("isPinned") ?? "") === "on",
          tags: String(formData.get("tags") ?? "")
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean)
        })
      });

      setStatusMessage("Company knowledge saved.");
      await loadAtma();
    } catch (requestError) {
      setStatusMessage(
        requestError instanceof Error ? requestError.message : "Unable to save company knowledge."
      );
    }
  }

  async function handleAskAtma() {
    const token = getAuthToken();

    if (!token || !chatPrompt.trim()) {
      return;
    }

    setStatusMessage("ATMA is thinking...");

    try {
      const result = await authorizedRequest<AtmaChatResult>("/api/v1/atma/chat", token, {
        method: "POST",
        body: JSON.stringify({
          conversationId: activeConversationId ?? undefined,
          prompt: chatPrompt.trim()
        })
      });

      setActiveConversationId(result.conversationId);
      setChatAnswer(result.answer);
      setLatestGrounding(result.grounding ?? null);
      setChatPrompt("");
      setStatusMessage(result.suggestions.join(" | "));
      await loadAtma();
    } catch (requestError) {
      setStatusMessage(requestError instanceof Error ? requestError.message : "Unable to reach ATMA.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">ATMA</div>
          <h1>One memory and company knowledge layer across StepUp.</h1>
          <p>
            This is the shared personalization system for the suite. ATMA can store your working style,
            company mission, pinned operational knowledge, and prior chat context so future responses stay grounded.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">
              Back to workspace
            </Link>
            <Link className="button button-secondary" href="/workspace/build">
              Open StepUp Build
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">ATMA Chat</div>
          <h2>Context-aware workspace assistant</h2>
          {home ? (
            <div className="workspace-metrics">
              <div><strong>Profile</strong><p>{home.metrics.profileCompleteness}/6</p></div>
              <div><strong>Pinned knowledge</strong><p>{home.metrics.pinnedKnowledge}</p></div>
              <div><strong>Shared memories</strong><p>{home.metrics.sharedMemories}</p></div>
            </div>
          ) : null}
          <div className="field">
            <span>Ask ATMA</span>
            <textarea
              rows={5}
              value={chatPrompt}
              onChange={(event) => setChatPrompt(event.target.value)}
              placeholder="Remember that I prefer concise finance summaries and our company is focused on Indian manufacturing growth."
            />
          </div>
          <div className="hero-actions">
            <button className="button button-primary" type="button" onClick={() => void handleAskAtma()}>
              Ask ATMA
            </button>
          </div>
          {chatAnswer ? (
            <div className="stack-item">
              <strong>Latest answer</strong>
              <p>{chatAnswer}</p>
            </div>
          ) : null}
          {latestGrounding ? (
            <div className="stack-list">
              <div className="stack-item">
                <strong>Grounding used</strong>
                <p>
                  Memories: {latestGrounding.memoriesUsed.length} | Knowledge items: {latestGrounding.knowledgeUsed.length}
                </p>
              </div>
              {latestGrounding.memoriesUsed.slice(0, 2).map((memory) => (
                <div className="stack-item" key={memory.id}>
                  <strong>{memory.title}</strong>
                  <p>{memory.scope}</p>
                </div>
              ))}
              {latestGrounding.knowledgeUsed.slice(0, 2).map((item) => (
                <div className="stack-item" key={item.id}>
                  <strong>{item.title}</strong>
                  <p>{item.sourceModule}</p>
                </div>
              ))}
            </div>
          ) : null}
          {statusMessage ? <p className="muted">{statusMessage}</p> : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Profile</div>
          <h2>Teach ATMA how to work with you</h2>
          <form className="auth-form workspace-form" action={(formData) => void handleProfileSave(formData)}>
            <label className="field">
              <span>Preferred name</span>
              <input name="preferredName" defaultValue={home?.profile?.preferredName ?? ""} />
            </label>
            <label className="field">
              <span>Role focus</span>
              <input name="roleFocus" defaultValue={home?.profile?.roleFocus ?? ""} placeholder="Founder, finance lead, ops head" />
            </label>
            <label className="field">
              <span>Work style</span>
              <input name="workStyle" defaultValue={home?.profile?.workStyle ?? ""} placeholder="Fast decisions, weekly reviews, structured planning" />
            </label>
            <label className="field">
              <span>Response style</span>
              <input name="responseStyle" defaultValue={home?.profile?.responseStyle ?? ""} placeholder="Concise, data-first, action-oriented" />
            </label>
            <label className="field">
              <span>Company mission</span>
              <textarea rows={3} name="companyMission" defaultValue={home?.profile?.companyMission ?? ""} />
            </label>
            <label className="field">
              <span>Company context</span>
              <textarea rows={4} name="companyContext" defaultValue={home?.profile?.companyContext ?? ""} />
            </label>
            <label className="field">
              <span>Personal context</span>
              <textarea rows={4} name="personalContext" defaultValue={home?.profile?.personalContext ?? ""} />
            </label>
            <label className="field">
              <span>Priority themes</span>
              <input
                name="priorityThemes"
                defaultValue={home?.profile?.priorityThemes?.join(", ") ?? ""}
                placeholder="growth, collections, operations, hiring"
              />
            </label>
            <button className="button button-secondary" type="submit">
              Save ATMA profile
            </button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Memory</div>
          <h2>Save recurring context</h2>
          <form className="auth-form workspace-form" action={(formData) => void handleMemoryCreate(formData)}>
            <label className="field">
              <span>Scope</span>
              <select name="scope" defaultValue="PERSONAL">
                <option value="PERSONAL">Personal</option>
                <option value="COMPANY">Company</option>
                <option value="SHARED">Shared</option>
              </select>
            </label>
            <label className="field">
              <span>Title</span>
              <input name="title" placeholder="How I want daily briefings" />
            </label>
            <label className="field">
              <span>Content</span>
              <textarea rows={4} name="content" placeholder="Always give me the top risks first, then actions, then supporting detail." />
            </label>
            <label className="field">
              <span>Tags</span>
              <input name="tags" placeholder="briefing, founder, finance" />
            </label>
            <button className="button button-secondary" type="submit">
              Save memory
            </button>
          </form>

          <div className="workspace-list">
            {(home?.memories ?? []).map((memory) => (
              <div className="workspace-list-item" key={memory.id}>
                <div>
                  <strong>{memory.title}</strong>
                  <p>{memory.content}</p>
                </div>
                <span>{memory.scope}</span>
              </div>
            ))}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Company Knowledge</div>
          <h2>Pin what ATMA should know about the business</h2>
          <form className="auth-form workspace-form" action={(formData) => void handleKnowledgeCreate(formData)}>
            <label className="field">
              <span>Title</span>
              <input name="title" placeholder="Our pricing policy" />
            </label>
            <label className="field">
              <span>Source module</span>
              <input name="sourceModule" placeholder="pricing, support, sales, operations" />
            </label>
            <label className="field">
              <span>Source reference</span>
              <input name="sourceRef" placeholder="doc-123 or policy/pricing-v1" />
            </label>
            <label className="field">
              <span>Knowledge content</span>
              <textarea rows={4} name="content" placeholder="Enterprise deals need founder approval if discount exceeds 15%." />
            </label>
            <label className="field">
              <span>Tags</span>
              <input name="tags" placeholder="pricing, approvals, sales" />
            </label>
            <label className="checkbox-row">
              <input type="checkbox" name="isPinned" />
              Pin this item
            </label>
            <button className="button button-secondary" type="submit">
              Save company knowledge
            </button>
          </form>

          <div className="workspace-list">
            {(home?.knowledgeItems ?? []).map((item) => (
              <div className="workspace-list-item" key={item.id}>
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.content}</p>
                </div>
                <span>{item.sourceModule}</span>
              </div>
            ))}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Conversation History</div>
          <h2>Threads ATMA can continue from</h2>
          {opsQueue ? (
            <div className="workspace-metrics">
              <div><strong>Ops items</strong><p>{opsQueue.summary.total}</p></div>
              <div><strong>Critical</strong><p>{opsQueue.summary.critical}</p></div>
              <div><strong>High</strong><p>{opsQueue.summary.high}</p></div>
              <div><strong>Medium</strong><p>{opsQueue.summary.medium}</p></div>
            </div>
          ) : null}
          {loading ? <p className="muted">Loading ATMA workspace...</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
          <div className="workspace-list">
            {(home?.conversations ?? []).map((conversation) => (
              <button
                key={conversation.id}
                type="button"
                className={`workspace-list-item workspace-list-button${
                  activeConversationId === conversation.id ? " is-active" : ""
                }`}
                onClick={() => {
                  setActiveConversationId(conversation.id);
                  setChatAnswer(
                    conversation.messages[conversation.messages.length - 1]?.content ?? null
                  );
                  setLatestGrounding(null);
                }}
              >
                <div>
                  <strong>{conversation.title}</strong>
                  <p>{conversation.messages.map((message) => `${message.role}: ${message.content}`).join(" | ")}</p>
                </div>
                <span>{new Date(conversation.lastMessageAt).toLocaleDateString()}</span>
              </button>
            ))}
          </div>
          {readiness ? (
            <div className="stack-list">
              <div className="stack-item">
                <strong>
                  {readiness.blockers.length > 0
                    ? "ATMA conversation blocked"
                    : readiness.warnings.length > 0
                      ? "ATMA conversation needs grounding review"
                      : "ATMA conversation healthy"}
                </strong>
                <p>
                  Recommended action: {readiness.recommendedAction.replace(/_/g, " ")} | Messages:{" "}
                  {readiness.metrics.messageCount}
                </p>
                <p>
                  Pinned knowledge: {readiness.metrics.pinnedKnowledgeCount} | Recent shared memories:{" "}
                  {readiness.metrics.recentSharedMemories}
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
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">ATMA Ops Queue</div>
          <h2>Threads that need more grounding, replies, or durable memory</h2>
          <div className="workspace-list">
            {opsQueue?.items.length ? (
              opsQueue.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeConversationId === item.id ? " is-active" : ""}`}
                  onClick={() => setActiveConversationId(item.id)}
                >
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.priority.toUpperCase()} | {new Date(item.lastMessageAt).toLocaleString()}</p>
                    <p>{item.reasons[0]}</p>
                  </div>
                  <span>{item.recommendedAction.replace(/_/g, " ")}</span>
                </button>
              ))
            ) : (
              <p className="muted">{loading ? "Loading ATMA ops..." : "ATMA queue is healthy right now."}</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
