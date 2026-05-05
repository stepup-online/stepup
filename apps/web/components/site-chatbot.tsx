"use client";

import { useMemo, useState, useRef, useEffect } from "react";
import Link from "next/link";

const cannedReplies: Array<{ keywords: string[]; reply: string }> = [
  {
    keywords: ["price", "pricing", "cost"],
    reply:
      "StepUp is positioned as a rollout-led business platform with flexible deployment, stronger governance, and India-specific operations, not a copy of any competitor's pricing structure.",
  },
  {
    keywords: ["security", "safe", "compliance", "enterprise"],
    reply:
      "StepUp's site now highlights zero-knowledge vault direction, tenant isolation, auditability, TLS 1.3, AES-256, and readiness for enterprise controls like SOC 2 and DPDP-aligned handling.",
  },
  {
    keywords: ["scale", "1000", "core", "kubernetes"],
    reply:
      "The positioning is now explicitly built around PostgreSQL 16, Redis Cluster, BullMQ, Fastify, LiveKit, Docker, and Kubernetes so the scale narrative matches the architecture.",
  },
];

export function SiteChatbot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const isInitialMount = useRef(true);
  const panelRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && open) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    if (open) {
      const textarea = panelRef.current?.querySelector("textarea");
      textarea?.focus();
    } else {
      toggleRef.current?.focus();
    }
  }, [open]);

  const reply = useMemo(() => {
    const normalized = input.trim().toLowerCase();
    if (!normalized) {
      return "Ask about pricing, scale, security, or which StepUp app to start with.";
    }

    const match = cannedReplies.find((item) =>
      item.keywords.some((keyword) => normalized.includes(keyword)),
    );

    return (
      match?.reply ??
      "StepUp brings 78 apps, one AI layer, one data spine, and one India-first operating model together. For deeper answers, open pricing, security, or contact."
    );
  }, [input]);

  return (
    <div className={`site-chatbot${open ? " is-open" : ""}`}>
      <button
        ref={toggleRef}
        className="site-chatbot-toggle"
        type="button"
        aria-expanded={open}
        aria-controls="chatbot-panel"
        onClick={() => setOpen((current) => !current)}
      >
        ATMA Chat
      </button>
      {open ? (
        <div id="chatbot-panel" ref={panelRef} className="site-chatbot-panel">
          <div className="site-chatbot-head">
            <strong>ATMA Concierge</strong>
            <span>Website assistant</span>
          </div>
          <label className="field">
            <span>Ask ATMA</span>
            <textarea
              rows={3}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="How does StepUp pricing work?"
            />
          </label>
          <div className="site-chatbot-response">
            <p>{reply}</p>
          </div>
          <div className="site-chatbot-links">
            <Link href="/pricing">Pricing</Link>
            <Link href="/security">Security</Link>
            <Link href="/contact">Talk to us</Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
