import { describe, expect, it } from "vitest";
import {
  applyWriterTemplateToDocument,
  buildWriterChangeEntry,
  getWriterState,
  getWriterTemplate
} from "./writer.utils";

describe("writer helpers", () => {
  it("builds tracked changes for title, content, status, and template updates", () => {
    const entry = buildWriterChangeEntry({
      existing: {
        title: "Proposal",
        contentText: "<p>Old</p>",
        status: "DRAFT",
        templateName: "Proposal"
      },
      next: {
        title: "Final Proposal",
        contentText: "<p>New</p>",
        status: "REVIEW",
        templateName: "SOW"
      },
      actor: {
        id: "user_1",
        name: "Vidit"
      }
    });

    expect(entry).not.toBeNull();
    expect(entry?.changedFields).toEqual(["title", "content", "status", "template"]);
    expect(entry?.authorName).toBe("Vidit");
  });

  it("normalizes writer state and discards malformed records", () => {
    const state = getWriterState({
      comments: [
        {
          id: "c1",
          body: "Looks good",
          kind: "COMMENT",
          authorId: "u1",
          authorName: "Asha",
          createdAt: "2026-04-14T00:00:00.000Z"
        },
        {
          id: 123,
          body: "bad"
        }
      ],
      collaborators: [
        {
          id: "col1",
          name: "Ravi",
          email: "ravi@example.com",
          role: "REVIEWER",
          status: "ACTIVE",
          addedAt: "2026-04-14T00:00:00.000Z",
          updatedAt: "2026-04-14T00:00:00.000Z"
        },
        {
          id: "bad",
          name: "Bad",
          email: "bad@example.com",
          role: "OWNER",
          status: "ACTIVE"
        }
      ],
      changes: [
        {
          id: "chg1",
          authorId: "u1",
          authorName: "Asha",
          createdAt: "2026-04-14T00:00:00.000Z",
          summary: "Updated title",
          changedFields: ["title"],
          previousTitle: "Old",
          previousContentText: "<p>Old</p>",
          previousStatus: "DRAFT",
          previousTemplateName: "Proposal",
          nextTitle: "New",
          nextContentText: "<p>New</p>",
          nextStatus: "REVIEW",
          nextTemplateName: "Proposal"
        }
      ],
      templateKey: "proposal"
    });

    expect(state.comments).toHaveLength(1);
    expect(state.collaborators).toHaveLength(1);
    expect(state.changes).toHaveLength(1);
    expect(state.templateKey).toBe("proposal");
  });

  it("applies a writer template into a document shell", () => {
    const template = getWriterTemplate("proposal");
    expect(template).not.toBeNull();

    const next = applyWriterTemplateToDocument(
      {
        title: "",
        contentText: "",
        templateName: null
      },
      template!
    );

    expect(next.title).toBe(template?.title);
    expect(next.templateName).toBe(template?.templateName);
    expect(next.contentText).toContain("Executive Summary");
  });
});
