import { describe, expect, it } from "vitest";
import {
  applyWriterTemplateToDocument,
  buildWriterChangeEntry,
  getWriterState,
  getWriterTemplate
} from "./writer.utils";

describe("writer utils", () => {
  it("returns a known starter template", () => {
    const template = getWriterTemplate("proposal");

    expect(template?.name).toBe("Service Proposal");
    expect(template?.templateName).toBe("Proposal");
    expect(template?.contentText).toContain("Executive Summary");
  });

  it("builds a tracked change when a document is updated", () => {
    const change = buildWriterChangeEntry({
      existing: {
        title: "Draft brief",
        contentText: "<p>Old content</p>",
        status: "DRAFT",
        templateName: null
      },
      next: {
        title: "Draft brief",
        contentText: "<p>New content</p>",
        status: "REVIEW",
        templateName: "Meeting Brief"
      },
      actor: {
        id: "user_1",
        name: "Writer User"
      }
    });

    expect(change).not.toBeNull();
    expect(change?.changedFields).toEqual(["content", "status", "template"]);
    expect(change?.previousStatus).toBe("DRAFT");
    expect(change?.nextStatus).toBe("REVIEW");
  });

  it("returns null when no tracked fields changed", () => {
    const change = buildWriterChangeEntry({
      existing: {
        title: "Document",
        contentText: "<p>Same</p>",
        status: "DRAFT",
        templateName: null
      },
      next: {
        title: "Document",
        contentText: "<p>Same</p>",
        status: "DRAFT",
        templateName: null
      },
      actor: {
        id: "user_1",
        name: "Writer User"
      }
    });

    expect(change).toBeNull();
  });

  it("normalizes stored writer state", () => {
    const state = getWriterState({
      comments: [{ id: "c1", body: "Looks good", kind: "COMMENT", authorId: "u1", authorName: "A", createdAt: "2026-04-01T00:00:00.000Z" }],
      collaborators: [{ id: "x1", name: "Priya", email: "priya@example.com", role: "REVIEWER", status: "INVITED", addedAt: "2026-04-01T00:00:00.000Z", updatedAt: "2026-04-01T00:00:00.000Z" }],
      changes: [{ id: "h1", authorId: "u1", authorName: "A", createdAt: "2026-04-01T00:00:00.000Z", summary: "Updated content", changedFields: ["content"], previousTitle: "Old", previousContentText: "A", previousStatus: "DRAFT", previousTemplateName: null, nextTitle: "Old", nextContentText: "B", nextStatus: "REVIEW", nextTemplateName: "Proposal" }],
      templateKey: "proposal"
    });

    expect(state.comments).toHaveLength(1);
    expect(state.collaborators).toHaveLength(1);
    expect(state.changes).toHaveLength(1);
    expect(state.templateKey).toBe("proposal");
  });

  it("applies a template while preserving a non-empty title", () => {
    const template = getWriterTemplate("policy");
    if (!template) {
      throw new Error("Expected policy template.");
    }

    const next = applyWriterTemplateToDocument(
      {
        title: "Finance policy memo",
        contentText: "<p>Old body</p>",
        templateName: null
      },
      template
    );

    expect(next.title).toBe("Finance policy memo");
    expect(next.templateName).toBe("Policy");
    expect(next.contentText).toContain("Policy Statement");
  });
});
