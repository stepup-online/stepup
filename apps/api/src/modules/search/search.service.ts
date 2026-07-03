import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type { SearchQueryInput } from "./search.schema";

const db = prisma as any;

type SearchResultItem = {
  id: string;
  module: string;
  entityType: string;
  title: string;
  snippet: string;
  href: string;
  score: number;
  lane: "keyword" | "knowledge";
  metadata?: Record<string, unknown>;
};

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeText(value: string | null | undefined) {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

function buildSnippet(text: string, pattern: RegExp) {
  const cleanText = normalizeText(text);
  if (!cleanText) {
    return "";
  }

  const match = pattern.exec(cleanText);

  if (!match) {
    return cleanText.slice(0, 180);
  }

  const start = Math.max(0, match.index - 60);
  const end = Math.min(cleanText.length, match.index + match[0].length + 120);
  const snippet = cleanText.slice(start, end);
  return `${start > 0 ? "..." : ""}${snippet}${end < cleanText.length ? "..." : ""}`;
}

function countMatches(haystack: string, terms: string[]) {
  return terms.reduce((sum, term) => {
    if (!term) {
      return sum;
    }

    let cursor = 0;
    let count = 0;

    while (true) {
      const index = haystack.indexOf(term, cursor);
      if (index === -1) {
        break;
      }
      count += 1;
      cursor = index + term.length;
    }

    return sum + count;
  }, 0);
}

function computeScore(input: {
  title: string;
  body: string;
  queryLower: string;
  terms: string[];
  lane: "keyword" | "knowledge";
  boosts?: number;
}) {
  const titleText = normalizeText(input.title).toLowerCase();
  const bodyText = normalizeText(input.body).toLowerCase();
  const exactInTitle = titleText.includes(input.queryLower) ? 12 : 0;
  const exactInBody = bodyText.includes(input.queryLower) ? 6 : 0;
  const titleMatches = countMatches(titleText, input.terms) * 4;
  const bodyMatches = countMatches(bodyText, input.terms) * 2;
  const laneBoost = input.lane === "knowledge" ? 3 : 0;
  return exactInTitle + exactInBody + titleMatches + bodyMatches + laneBoost + (input.boosts ?? 0);
}

export const searchService = {
  async search(session: RequestSession, input: SearchQueryInput) {
    const startedAt = Date.now();
    const query = input.q.trim();
    const queryLower = query.toLowerCase();
    const terms = queryLower.split(/\s+/).filter(Boolean);
    const queryPattern = new RegExp(escapeRegExp(query), "i");
    const take = Math.max(5, Math.min(input.limit, 50));

    const [
      projects,
      documents,
      articles,
      tickets,
      invoices,
      bookAccounts,
      ledgerEntries,
      payrollRuns,
      gstReturns,
      billingPlans,
      billingSubscriptions,
      reportDefinitions,
      reportRuns,
      workflows,
      knowledgeItems,
      memories
    ] = await Promise.all([
      db.project.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { slug: { contains: query, mode: "insensitive" } },
            { description: { contains: query, mode: "insensitive" } }
          ]
        },
        take
      }),
      db.document.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { content: { contains: query, mode: "insensitive" } }
          ]
        },
        take
      }),
      db.knowledgeBaseArticle.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { summary: { contains: query, mode: "insensitive" } },
            { body: { contains: query, mode: "insensitive" } },
            { category: { contains: query, mode: "insensitive" } }
          ]
        },
        take
      }),
      db.deskTicket.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { requesterName: { contains: query, mode: "insensitive" } },
            { requesterEmail: { contains: query, mode: "insensitive" } },
            { description: { contains: query, mode: "insensitive" } }
          ]
        },
        take
      }),
      db.invoice.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [
            { invoiceNumber: { contains: query, mode: "insensitive" } },
            { customerName: { contains: query, mode: "insensitive" } },
            { customerEmail: { contains: query, mode: "insensitive" } },
            { notes: { contains: query, mode: "insensitive" } }
          ]
        },
        take
      }),
      db.bookAccount.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [
            { code: { contains: query, mode: "insensitive" } },
            { name: { contains: query, mode: "insensitive" } },
            { type: { contains: query, mode: "insensitive" } },
            { category: { contains: query, mode: "insensitive" } }
          ]
        },
        take
      }),
      db.ledgerEntry.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [
            { description: { contains: query, mode: "insensitive" } },
            { reference: { contains: query, mode: "insensitive" } }
          ]
        },
        include: {
          account: true
        },
        orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
        take
      }),
      db.payrollRun.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [
            { period: { contains: query, mode: "insensitive" } },
            { status: { contains: query, mode: "insensitive" } },
            {
              items: {
                some: {
                  OR: [
                    { employeeName: { contains: query, mode: "insensitive" } },
                    { employeeEmail: { contains: query, mode: "insensitive" } }
                  ]
                }
              }
            }
          ]
        },
        include: {
          items: {
            where: {
              OR: [
                { employeeName: { contains: query, mode: "insensitive" } },
                { employeeEmail: { contains: query, mode: "insensitive" } }
              ]
            },
            take
          }
        },
        orderBy: { updatedAt: "desc" },
        take
      }),
      db.gstReturn.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [
            { returnType: { contains: query, mode: "insensitive" } },
            { period: { contains: query, mode: "insensitive" } },
            { status: { contains: query, mode: "insensitive" } }
          ]
        },
        orderBy: { updatedAt: "desc" },
        take
      }),
      db.billingPlan.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { interval: { contains: query, mode: "insensitive" } },
            { status: { contains: query, mode: "insensitive" } }
          ]
        },
        orderBy: { updatedAt: "desc" },
        take
      }),
      db.billingSubscription.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [
            { customerName: { contains: query, mode: "insensitive" } },
            { customerEmail: { contains: query, mode: "insensitive" } },
            { status: { contains: query, mode: "insensitive" } },
            { lastCollectionReference: { contains: query, mode: "insensitive" } }
          ]
        },
        include: {
          billingPlan: true
        },
        orderBy: { updatedAt: "desc" },
        take
      }),
      db.reportDefinition.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { category: { contains: query, mode: "insensitive" } },
            { schedule: { contains: query, mode: "insensitive" } }
          ]
        },
        include: {
          runs: {
            orderBy: { createdAt: "desc" },
            take: 3
          }
        },
        orderBy: { updatedAt: "desc" },
        take
      }),
      db.reportRun.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [
            { status: { contains: query, mode: "insensitive" } },
            { outputFormat: { contains: query, mode: "insensitive" } },
            { generatedSummary: { contains: query, mode: "insensitive" } },
            { error: { contains: query, mode: "insensitive" } }
          ]
        },
        include: {
          report: true
        },
        orderBy: { createdAt: "desc" },
        take
      }),
      db.automateWorkflow.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [{ name: { contains: query, mode: "insensitive" } }]
        },
        take
      }),
      db.atmaKnowledgeItem.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { content: { contains: query, mode: "insensitive" } }
          ]
        },
        take
      }),
      db.atmaMemory.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [
            { userId: session.user.id },
            { scope: "COMPANY" }
          ],
          AND: [
            {
              OR: [
                { title: { contains: query, mode: "insensitive" } },
                { content: { contains: query, mode: "insensitive" } }
              ]
            }
          ]
        },
        take
      })
    ]);

    const items: SearchResultItem[] = [
      ...projects.map((item: any) => ({
        id: item.id,
        module: "projects",
        entityType: "project",
        title: item.name,
        snippet: buildSnippet(`${item.slug} ${item.description ?? ""}`, queryPattern),
        href: "/workspace/projects",
        lane: "keyword" as const,
        score: computeScore({
          title: item.name,
          body: `${item.slug} ${item.description ?? ""}`,
          queryLower,
          terms,
          lane: "keyword"
        })
      })),
      ...documents.map((item: any) => ({
        id: item.id,
        module: "documents",
        entityType: "document",
        title: item.title,
        snippet: buildSnippet(item.content, queryPattern),
        href: "/workspace/documents",
        lane: "keyword" as const,
        score: computeScore({
          title: item.title,
          body: item.content,
          queryLower,
          terms,
          lane: "keyword"
        })
      })),
      ...articles.map((item: any) => ({
        id: item.id,
        module: "knowledge-base",
        entityType: "article",
        title: item.title,
        snippet: buildSnippet(`${item.summary ?? ""} ${item.body}`, queryPattern),
        href: "/workspace/knowledge-base",
        lane: "knowledge" as const,
        score: computeScore({
          title: item.title,
          body: `${item.summary ?? ""} ${item.body} ${item.category}`,
          queryLower,
          terms,
          lane: input.mode === "blended" ? "knowledge" : "keyword",
          boosts: item.isPinned ? 4 : 0
        })
      })),
      ...tickets.map((item: any) => ({
        id: item.id,
        module: "desk",
        entityType: "ticket",
        title: item.title,
        snippet: buildSnippet(`${item.requesterName ?? ""} ${item.requesterEmail ?? ""} ${item.description ?? ""}`, queryPattern),
        href: "/workspace/desk",
        lane: "keyword" as const,
        score: computeScore({
          title: item.title,
          body: `${item.requesterName ?? ""} ${item.requesterEmail ?? ""} ${item.description ?? ""}`,
          queryLower,
          terms,
          lane: "keyword"
        })
      })),
      ...invoices.map((item: any) => ({
        id: item.id,
        module: "invoicing",
        entityType: "invoice",
        title: `${item.invoiceNumber} - ${item.customerName}`,
        snippet: buildSnippet(`${item.customerEmail ?? ""} ${item.notes ?? ""}`, queryPattern),
        href: "/workspace/invoicing",
        lane: "keyword" as const,
        score: computeScore({
          title: `${item.invoiceNumber} ${item.customerName}`,
          body: `${item.customerEmail ?? ""} ${item.notes ?? ""}`,
          queryLower,
          terms,
          lane: "keyword"
        }),
        metadata: {
          status: item.status,
          totalAmount: item.totalAmount
        }
      })),
      ...bookAccounts.map((item: any) => ({
        id: item.id,
        module: "books",
        entityType: "account",
        title: `${item.code} - ${item.name}`,
        snippet: buildSnippet(`${item.type} ${item.category}`, queryPattern),
        href: "/workspace/books",
        lane: "keyword" as const,
        score: computeScore({
          title: `${item.code} ${item.name}`,
          body: `${item.type} ${item.category}`,
          queryLower,
          terms,
          lane: "keyword",
          boosts: 2
        }),
        metadata: {
          category: item.category,
          balance: item.balance
        }
      })),
      ...ledgerEntries.map((item: any) => ({
        id: item.id,
        module: "books",
        entityType: "journal",
        title: item.reference ? `${item.reference} - ${item.description}` : item.description,
        snippet: buildSnippet(`${item.account?.code ?? ""} ${item.account?.name ?? ""} Dr ${item.debit} Cr ${item.credit}`, queryPattern),
        href: "/workspace/books",
        lane: "keyword" as const,
        score: computeScore({
          title: `${item.reference ?? ""} ${item.description}`,
          body: `${item.account?.code ?? ""} ${item.account?.name ?? ""} ${item.debit} ${item.credit}`,
          queryLower,
          terms,
          lane: "keyword",
          boosts: 1
        }),
        metadata: {
          reference: item.reference,
          accountCode: item.account?.code
        }
      })),
      ...payrollRuns.map((item: any) => ({
        id: item.id,
        module: "payroll",
        entityType: "payroll_run",
        title: `Payroll ${item.period}`,
        snippet: buildSnippet(
          `${item.status} ${item.items.map((payrollItem: any) => `${payrollItem.employeeName} ${payrollItem.employeeEmail ?? ""}`).join(" ")}`,
          queryPattern
        ),
        href: "/workspace/payroll",
        lane: "keyword" as const,
        score: computeScore({
          title: `Payroll ${item.period} ${item.status}`,
          body: item.items.map((payrollItem: any) => `${payrollItem.employeeName} ${payrollItem.employeeEmail ?? ""}`).join(" "),
          queryLower,
          terms,
          lane: "keyword",
          boosts: item.status === "PAID" ? 1 : 2
        }),
        metadata: {
          status: item.status,
          netTotal: item.netTotal
        }
      })),
      ...gstReturns.map((item: any) => ({
        id: item.id,
        module: "gst",
        entityType: "return",
        title: `${item.returnType} ${item.period}`,
        snippet: buildSnippet(`${item.status} liability ${item.netLiability}`, queryPattern),
        href: "/workspace/gst",
        lane: "keyword" as const,
        score: computeScore({
          title: `${item.returnType} ${item.period} ${item.status}`,
          body: `${item.netLiability} ${item.outwardTax} ${item.inwardTax}`,
          queryLower,
          terms,
          lane: "keyword",
          boosts: item.status === "DRAFT" ? 2 : 1
        }),
        metadata: {
          status: item.status,
          netLiability: item.netLiability
        }
      })),
      ...billingPlans.map((item: any) => ({
        id: item.id,
        module: "billing",
        entityType: "plan",
        title: item.name,
        snippet: buildSnippet(`${item.interval} ${item.status} subscribers ${item.subscribers} mrr ${item.mrr}`, queryPattern),
        href: "/workspace/billing",
        lane: "keyword" as const,
        score: computeScore({
          title: item.name,
          body: `${item.interval} ${item.status} ${item.subscribers} ${item.mrr}`,
          queryLower,
          terms,
          lane: "keyword",
          boosts: item.status === "ACTIVE" ? 2 : 1
        }),
        metadata: {
          interval: item.interval,
          price: item.price,
          subscribers: item.subscribers,
          mrr: item.mrr
        }
      })),
      ...billingSubscriptions.map((item: any) => ({
        id: item.id,
        module: "billing",
        entityType: "subscription",
        title: `${item.customerName} - ${item.billingPlan?.name ?? "Subscription"}`,
        snippet: buildSnippet(
          `${item.customerEmail} ${item.status} ${item.lastCollectionReference ?? ""}`,
          queryPattern
        ),
        href: "/workspace/billing",
        lane: "keyword" as const,
        score: computeScore({
          title: `${item.customerName} ${item.billingPlan?.name ?? ""}`,
          body: `${item.customerEmail} ${item.status} ${item.lastCollectionReference ?? ""}`,
          queryLower,
          terms,
          lane: "keyword",
          boosts: item.status === "PAST_DUE" ? 3 : 1
        }),
        metadata: {
          status: item.status,
          renewsAt: item.renewsAt
        }
      })),
      ...reportDefinitions.map((item: any) => ({
        id: item.id,
        module: "reports",
        entityType: "report",
        title: item.name,
        snippet: buildSnippet(
          `${item.category} ${item.schedule ?? "manual"} ${item.runs.map((run: any) => `${run.status} ${run.generatedSummary ?? ""}`).join(" ")}`,
          queryPattern
        ),
        href: "/workspace/reports",
        lane: "keyword" as const,
        score: computeScore({
          title: `${item.name} ${item.category}`,
          body: `${item.schedule ?? ""} ${item.runs.map((run: any) => `${run.status} ${run.generatedSummary ?? ""}`).join(" ")}`,
          queryLower,
          terms,
          lane: "keyword"
        }),
        metadata: {
          format: item.format,
          lastGeneratedAt: item.lastGeneratedAt
        }
      })),
      ...reportRuns.map((item: any) => ({
        id: item.id,
        module: "reports",
        entityType: "report_run",
        title: `${item.report?.name ?? "Report"} run`,
        snippet: buildSnippet(
          `${item.status} ${item.outputFormat} ${item.generatedSummary ?? ""} ${item.error ?? ""}`,
          queryPattern
        ),
        href: "/workspace/reports",
        lane: "keyword" as const,
        score: computeScore({
          title: `${item.report?.name ?? "Report"} ${item.status} ${item.outputFormat}`,
          body: `${item.generatedSummary ?? ""} ${item.error ?? ""}`,
          queryLower,
          terms,
          lane: "keyword"
        }),
        metadata: {
          status: item.status,
          outputFormat: item.outputFormat,
          storageUrl: item.storageUrl,
          jobId: item.jobId
        }
      })),
      ...workflows.map((item: any) => ({
        id: item.id,
        module: "automate",
        entityType: "workflow",
        title: item.name,
        snippet: buildSnippet(`${item.triggerType} ${JSON.stringify(item.definition ?? {})}`, queryPattern),
        href: "/workspace/automate",
        lane: "keyword" as const,
        score: computeScore({
          title: item.name,
          body: `${item.triggerType} ${JSON.stringify(item.definition ?? {})}`,
          queryLower,
          terms,
          lane: "keyword"
        })
      })),
      ...knowledgeItems.map((item: any) => ({
        id: item.id,
        module: "atma",
        entityType: "knowledge",
        title: item.title,
        snippet: buildSnippet(item.content, queryPattern),
        href: "/workspace/atma",
        lane: "knowledge" as const,
        score: computeScore({
          title: item.title,
          body: `${item.content} ${(item.tags ?? []).join(" ")}`,
          queryLower,
          terms,
          lane: input.mode === "blended" ? "knowledge" : "keyword",
          boosts: item.isPinned ? 5 : 0
        }),
        metadata: {
          sourceModule: item.sourceModule
        }
      })),
      ...memories.map((item: any) => ({
        id: item.id,
        module: "atma",
        entityType: "memory",
        title: item.title,
        snippet: buildSnippet(item.content, queryPattern),
        href: "/workspace/atma",
        lane: "knowledge" as const,
        score: computeScore({
          title: item.title,
          body: `${item.content} ${(item.tags ?? []).join(" ")}`,
          queryLower,
          terms,
          lane: input.mode === "blended" ? "knowledge" : "keyword",
          boosts: item.scope === "PERSONAL" ? 2 : 0
        }),
        metadata: {
          scope: item.scope,
          source: item.source
        }
      }))
    ]
      .sort((left, right) => right.score - left.score)
      .slice(0, input.limit);

    const grouped = items.reduce<Record<string, SearchResultItem[]>>((accumulator, item) => {
      accumulator[item.module] ??= [];
      accumulator[item.module].push(item);
      return accumulator;
    }, {});

    return {
      query,
      mode: input.mode,
      total: items.length,
      tookMs: Date.now() - startedAt,
      grouped,
      items
    };
  }
};
