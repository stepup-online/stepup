import { randomUUID } from "node:crypto";

export type WriterCommentRecord = {
  id: string;
  body: string;
  kind: "COMMENT" | "REVIEW_NOTE";
  authorId: string;
  authorName: string;
  createdAt: string;
};

export type WriterCollaboratorRecord = {
  id: string;
  name: string;
  email: string;
  role: "EDITOR" | "REVIEWER" | "APPROVER";
  status: "INVITED" | "ACTIVE" | "CHANGES_REQUESTED";
  addedAt: string;
  updatedAt: string;
};

export type WriterChangeRecord = {
  id: string;
  authorId: string;
  authorName: string;
  createdAt: string;
  summary: string;
  changedFields: string[];
  previousTitle: string;
  previousContentText: string;
  previousStatus: string;
  previousTemplateName: string | null;
  nextTitle: string;
  nextContentText: string;
  nextStatus: string;
  nextTemplateName: string | null;
};

export type WriterDocumentState = {
  comments: WriterCommentRecord[];
  collaborators: WriterCollaboratorRecord[];
  changes: WriterChangeRecord[];
  templateKey: string | null;
};

export type WriterTemplateDefinition = {
  key: string;
  name: string;
  category: string;
  description: string;
  title: string;
  templateName: string;
  contentText: string;
};

type WriterChangeInput = {
  existing: {
    title: string;
    contentText: string;
    status: string;
    templateName: string | null;
  };
  next: {
    title: string;
    contentText: string;
    status: string;
    templateName: string | null;
  };
  actor: {
    id: string;
    name: string;
  };
  summary?: string;
};

const writerTemplates: WriterTemplateDefinition[] = [
  {
    key: "proposal",
    name: "Service Proposal",
    category: "Sales",
    description: "A structured proposal for solution scope, timeline, and commercials.",
    title: "Service Proposal",
    templateName: "Proposal",
    contentText:
      "<h1>Executive Summary</h1><p>Summarize the customer problem, proposed solution, and expected outcome.</p><h2>Scope</h2><p>List the services, deliverables, and assumptions.</p><h2>Timeline</h2><p>Break the rollout into phases with owners and dates.</p><h2>Commercials</h2><p>Document pricing, payment milestones, and validity.</p>"
  },
  {
    key: "sow",
    name: "Statement of Work",
    category: "Delivery",
    description: "A detailed execution agreement covering workstream scope and governance.",
    title: "Statement of Work",
    templateName: "SOW",
    contentText:
      "<h1>Project Overview</h1><p>Describe the engagement objective and target outcomes.</p><h2>Deliverables</h2><p>Define each deliverable, acceptance condition, and owner.</p><h2>Dependencies</h2><p>Capture assumptions, prerequisites, and client inputs.</p><h2>Governance</h2><p>List review cadence, escalation path, and sign-off rules.</p>"
  },
  {
    key: "meeting-brief",
    name: "Meeting Brief",
    category: "Operations",
    description: "A concise internal brief for decision meetings and operating reviews.",
    title: "Meeting Brief",
    templateName: "Meeting Brief",
    contentText:
      "<h1>Meeting Objective</h1><p>State the decision or review outcome needed.</p><h2>Context</h2><p>Summarize the key facts, metrics, and open issues.</p><h2>Decisions Needed</h2><p>List the choices that need approval.</p><h2>Next Actions</h2><p>Assign owners and dates for each follow-up.</p>"
  },
  {
    key: "policy",
    name: "Policy Memo",
    category: "Compliance",
    description: "A policy or governance memo with rationale, controls, and enforcement.",
    title: "Policy Memo",
    templateName: "Policy",
    contentText:
      "<h1>Policy Statement</h1><p>Explain the required rule or standard.</p><h2>Rationale</h2><p>Capture the business, legal, or operational reason.</p><h2>Control Requirements</h2><p>List mandatory controls, approvals, and evidence.</p><h2>Exceptions</h2><p>Explain how exception requests are handled.</p>"
  }
];

function asObject(value: unknown) {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function toCommentRecord(value: unknown): WriterCommentRecord | null {
  const item = asObject(value);
  if (typeof item.id !== "string" || typeof item.body !== "string" || typeof item.kind !== "string") {
    return null;
  }

  if (item.kind !== "COMMENT" && item.kind !== "REVIEW_NOTE") {
    return null;
  }

  return {
    id: item.id,
    body: item.body,
    kind: item.kind,
    authorId: typeof item.authorId === "string" ? item.authorId : "unknown",
    authorName: typeof item.authorName === "string" ? item.authorName : "Unknown",
    createdAt: typeof item.createdAt === "string" ? item.createdAt : new Date(0).toISOString()
  };
}

function toCollaboratorRecord(value: unknown): WriterCollaboratorRecord | null {
  const item = asObject(value);
  if (
    typeof item.id !== "string" ||
    typeof item.name !== "string" ||
    typeof item.email !== "string" ||
    typeof item.role !== "string" ||
    typeof item.status !== "string"
  ) {
    return null;
  }

  if (!["EDITOR", "REVIEWER", "APPROVER"].includes(item.role)) {
    return null;
  }

  if (!["INVITED", "ACTIVE", "CHANGES_REQUESTED"].includes(item.status)) {
    return null;
  }

  return {
    id: item.id,
    name: item.name,
    email: item.email,
    role: item.role as WriterCollaboratorRecord["role"],
    status: item.status as WriterCollaboratorRecord["status"],
    addedAt: typeof item.addedAt === "string" ? item.addedAt : new Date(0).toISOString(),
    updatedAt: typeof item.updatedAt === "string" ? item.updatedAt : new Date(0).toISOString()
  };
}

function toChangeRecord(value: unknown): WriterChangeRecord | null {
  const item = asObject(value);
  if (
    typeof item.id !== "string" ||
    typeof item.authorId !== "string" ||
    typeof item.authorName !== "string" ||
    typeof item.createdAt !== "string" ||
    typeof item.summary !== "string" ||
    !Array.isArray(item.changedFields) ||
    typeof item.previousTitle !== "string" ||
    typeof item.previousContentText !== "string" ||
    typeof item.previousStatus !== "string" ||
    typeof item.nextTitle !== "string" ||
    typeof item.nextContentText !== "string" ||
    typeof item.nextStatus !== "string"
  ) {
    return null;
  }

  return {
    id: item.id,
    authorId: item.authorId,
    authorName: item.authorName,
    createdAt: item.createdAt,
    summary: item.summary,
    changedFields: item.changedFields.filter((field): field is string => typeof field === "string"),
    previousTitle: item.previousTitle,
    previousContentText: item.previousContentText,
    previousStatus: item.previousStatus,
    previousTemplateName: typeof item.previousTemplateName === "string" ? item.previousTemplateName : null,
    nextTitle: item.nextTitle,
    nextContentText: item.nextContentText,
    nextStatus: item.nextStatus,
    nextTemplateName: typeof item.nextTemplateName === "string" ? item.nextTemplateName : null
  };
}

export function getWriterState(value: unknown): WriterDocumentState {
  const object = asObject(value);
  const comments = Array.isArray(object.comments)
    ? object.comments.map(toCommentRecord).filter((item): item is WriterCommentRecord => Boolean(item))
    : [];
  const collaborators = Array.isArray(object.collaborators)
    ? object.collaborators
        .map(toCollaboratorRecord)
        .filter((item): item is WriterCollaboratorRecord => Boolean(item))
    : [];
  const changes = Array.isArray(object.changes)
    ? object.changes.map(toChangeRecord).filter((item): item is WriterChangeRecord => Boolean(item))
    : [];

  return {
    comments,
    collaborators,
    changes,
    templateKey: typeof object.templateKey === "string" ? object.templateKey : null
  };
}

export function serializeWriterState(state: WriterDocumentState) {
  return {
    comments: state.comments,
    collaborators: state.collaborators,
    changes: state.changes,
    templateKey: state.templateKey
  };
}

export function listWriterTemplates() {
  return writerTemplates;
}

export function getWriterTemplate(templateKey: string) {
  return writerTemplates.find((template) => template.key === templateKey) ?? null;
}

export function findWriterTemplateByName(templateName: string | null | undefined) {
  if (!templateName) {
    return null;
  }

  return (
    writerTemplates.find(
      (template) => template.templateName.toLowerCase() === String(templateName).trim().toLowerCase()
    ) ?? null
  );
}

export function applyWriterTemplateToDocument(
  document: { title: string; contentText: string; templateName: string | null },
  template: WriterTemplateDefinition
) {
  return {
    title: document.title.trim() ? document.title : template.title,
    contentText: template.contentText,
    templateName: template.templateName
  };
}

export function buildWriterChangeEntry(input: WriterChangeInput): WriterChangeRecord | null {
  const changedFields = [
    input.existing.title !== input.next.title ? "title" : null,
    input.existing.contentText !== input.next.contentText ? "content" : null,
    input.existing.status !== input.next.status ? "status" : null,
    (input.existing.templateName ?? null) !== (input.next.templateName ?? null) ? "template" : null
  ].filter((field): field is string => Boolean(field));

  if (!changedFields.length) {
    return null;
  }

  return {
    id: randomUUID(),
    authorId: input.actor.id,
    authorName: input.actor.name,
    createdAt: new Date().toISOString(),
    summary: input.summary ?? `Updated ${changedFields.join(", ")}`,
    changedFields,
    previousTitle: input.existing.title,
    previousContentText: input.existing.contentText,
    previousStatus: input.existing.status,
    previousTemplateName: input.existing.templateName,
    nextTitle: input.next.title,
    nextContentText: input.next.contentText,
    nextStatus: input.next.status,
    nextTemplateName: input.next.templateName
  };
}
