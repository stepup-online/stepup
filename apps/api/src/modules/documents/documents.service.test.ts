import { describe, expect, it } from "vitest";
import { buildDocumentAutomation, buildDocumentReadiness } from "./documents.service";

describe("documents workflow helpers", () => {
  it("blocks sharing when required reviewer approvals are pending", () => {
    const readiness = buildDocumentReadiness({
      id: "doc-1",
      title: "Launch brief",
      contentText: "This is a shareable launch brief with enough substance to pass the word-count threshold.",
      publicShareToken: "doc-public",
      updatedAt: "2026-04-10T00:00:00.000Z",
      parentId: null,
      children: [],
      versions: [
        {
          id: "v1",
          createdAt: "2026-04-09T00:00:00.000Z",
          versionNumber: 1
        }
      ],
      content: {
        type: "doc",
        text: "This is a shareable launch brief with enough substance to pass the word-count threshold.",
        comments: [],
        workflow: {
          accessMode: "restricted",
          reviewMode: "approval_required",
          requireApprovalsBeforeShare: true
        },
        publishing: {
          heroTitle: "Launch brief",
          heroSubtitle: "Public launch context",
          accentColor: "#9a3412",
          ctaLabel: "Open StepUp"
        },
        collaborators: [
          {
            id: "c1",
            name: "Asha",
            email: "asha@example.com",
            role: "reviewer",
            required: true,
            status: "invited",
            updatedAt: "2026-04-10T00:00:00.000Z"
          }
        ]
      }
    });

    expect(readiness.isReady).toBe(false);
    expect(readiness.blockers).toContain("Shared document is waiting on required reviewer approvals.");
  });

  it("suggests publishing work for stale shared documents with feedback", () => {
    const automation = buildDocumentAutomation(
      {
        id: "doc-2",
        title: "Operations memo",
        contentText: "This document has enough body content to be shared but still needs cleanup after review.",
        publicShareToken: "doc-public",
        updatedAt: "2026-02-01T00:00:00.000Z",
        versions: [
          {
            id: "v2",
            createdAt: "2026-02-01T00:00:00.000Z",
            versionNumber: 2
          }
        ],
        children: [],
        content: {
          type: "doc",
          text: "This document has enough body content to be shared but still needs cleanup after review.",
          comments: [
            {
              id: "cm1",
              body: "Please update the rollout notes.",
              authorName: "Mina",
              authorEmail: "mina@example.com",
              createdAt: "2026-03-15T00:00:00.000Z"
            }
          ],
          workflow: {
            accessMode: "team",
            reviewMode: "open",
            requireApprovalsBeforeShare: false
          },
          publishing: {
            heroTitle: "Operations memo",
            heroSubtitle: null,
            accentColor: "#9a3412",
            ctaLabel: "Open StepUp"
          },
          collaborators: []
        }
      },
      new Date("2026-04-12T00:00:00.000Z")
    );

    expect(automation.suggestions.some((item) => item.type === "RESOLVE_FEEDBACK")).toBe(true);
    expect(automation.suggestions.some((item) => item.type === "REFRESH_CONTENT")).toBe(true);
    expect(automation.suggestions.some((item) => item.type === "POLISH_PUBLISHING")).toBe(true);
  });
});
