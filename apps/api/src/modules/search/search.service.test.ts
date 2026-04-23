import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    project: { findMany: vi.fn() },
    document: { findMany: vi.fn() },
    knowledgeBaseArticle: { findMany: vi.fn() },
    deskTicket: { findMany: vi.fn() },
    invoice: { findMany: vi.fn() },
    bookAccount: { findMany: vi.fn() },
    ledgerEntry: { findMany: vi.fn() },
    payrollRun: { findMany: vi.fn() },
    gstReturn: { findMany: vi.fn() },
    billingPlan: { findMany: vi.fn() },
    billingSubscription: { findMany: vi.fn() },
    reportDefinition: { findMany: vi.fn() },
    reportRun: { findMany: vi.fn() },
    automateWorkflow: { findMany: vi.fn() },
    atmaKnowledgeItem: { findMany: vi.fn() },
    atmaMemory: { findMany: vi.fn() }
  }
}));

vi.mock("../../lib/prisma", () => ({
  prisma: prismaMock
}));

import { searchService } from "./search.service";

describe("search service", () => {
  beforeEach(() => {
    Object.values(prismaMock).forEach((model) => {
      model.findMany.mockReset();
      model.findMany.mockResolvedValue([]);
    });
  });

  it("returns finance modules in grouped tenant search results", async () => {
    prismaMock.bookAccount.findMany.mockResolvedValue([
      { id: "ba-1", code: "1100", name: "Accounts Receivable", type: "ASSET", category: "ASSET", balance: 2500 }
    ]);
    prismaMock.payrollRun.findMany.mockResolvedValue([
      { id: "pr-1", period: "2026-03", status: "PROCESSED", items: [], netTotal: 45000 }
    ]);
    prismaMock.gstReturn.findMany.mockResolvedValue([
      { id: "gst-1", returnType: "GSTR-3B", period: "2026-03", status: "DRAFT", netLiability: 12000, outwardTax: 15000, inwardTax: 3000 }
    ]);
    prismaMock.billingSubscription.findMany.mockResolvedValue([
      {
        id: "sub-1",
        customerName: "Acme Corp",
        customerEmail: "finance@acme.test",
        status: "PAST_DUE",
        renewsAt: new Date("2026-04-01T00:00:00.000Z"),
        lastCollectionReference: "pay_123",
        billingPlan: { name: "Growth" }
      }
    ]);
    prismaMock.reportDefinition.findMany.mockResolvedValue([
      {
        id: "rep-1",
        name: "Cash Position",
        category: "FINANCE",
        schedule: "Every Monday",
        format: "PDF",
        lastGeneratedAt: null,
        runs: [{ status: "FAILED", generatedSummary: "Storage unavailable" }]
      }
    ]);

    const result = await searchService.search(
      {
        tenant: { id: "tenant-1" },
        user: { id: "user-1" }
      } as any,
      { q: "finance", limit: 20, mode: "blended" }
    );

    expect(Object.keys(result.grouped)).toEqual(expect.arrayContaining(["books", "payroll", "gst", "billing", "reports"]));
    expect(result.items.some((item) => item.module === "books" && item.metadata?.balance === 2500)).toBe(true);
    expect(result.items.some((item) => item.module === "billing" && item.metadata?.status === "PAST_DUE")).toBe(true);
    expect(result.items.some((item) => item.module === "reports" && item.entityType === "report")).toBe(true);
  });

  it("keeps result count within the requested limit after finance expansion", async () => {
    prismaMock.bookAccount.findMany.mockResolvedValue(
      Array.from({ length: 10 }, (_, index) => ({
        id: `ba-${index}`,
        code: `11${index}`,
        name: `Finance account ${index}`,
        type: "ASSET",
        category: "ASSET",
        balance: index
      }))
    );

    const result = await searchService.search(
      {
        tenant: { id: "tenant-1" },
        user: { id: "user-1" }
      } as any,
      { q: "finance", limit: 5, mode: "keyword" }
    );

    expect(result.items).toHaveLength(5);
    expect(result.total).toBe(5);
  });
});
