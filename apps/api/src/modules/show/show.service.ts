import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type { AddSlideInput, CreateDeckInput, UpdateDeckInput, UpdateSlideInput } from "./show.schema";

const db = prisma as any;

function toPlainText(value: string) {
  return value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

type ShowDeckReadiness = {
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

type ShowOpsItem = {
  id: string;
  title: string;
  priority: "critical" | "high" | "medium";
  reasons: string[];
  recommendedAction: string;
  updatedAt: string;
  blockerCount: number;
  warningCount: number;
  status: string;
};

function getDaysSince(date: string) {
  return Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 86_400_000));
}

function buildDeckReadiness(deck: any): ShowDeckReadiness {
  const slides = Array.isArray(deck.slides) ? deck.slides : [];
  const blockers: string[] = [];
  const warnings: string[] = [];
  const emptySlideCount = slides.filter((slide: any) => toPlainText(slide.body ?? "").length < 20).length;
  const noteCoverageCount = slides.filter((slide: any) => typeof slide.notes === "string" && slide.notes.trim().length > 0).length;
  const sortOrders = slides.map((slide: any) => slide.sortOrder ?? 0);
  const duplicateOrderCount = sortOrders.filter((value: number, index: number) => sortOrders.indexOf(value) !== index).length;
  const daysSinceUpdate = getDaysSince(deck.updatedAt);

  if (!slides.length) {
    blockers.push("Deck has no slides.");
  }

  if (duplicateOrderCount > 0) {
    blockers.push("Deck has duplicate slide ordering.");
  }

  if ((deck.status === "REVIEW" || deck.status === "PUBLISHED") && emptySlideCount > 0) {
    blockers.push("Review and published decks cannot contain placeholder slides.");
  }

  if (deck.status === "PUBLISHED" && slides.length < 3) {
    blockers.push("Published decks need at least three slides.");
  }

  if ((deck.description ?? "").trim().length < 20) {
    warnings.push("Deck description is too thin.");
  }

  if (slides.length > 0 && noteCoverageCount === 0) {
    warnings.push("Deck has no presenter notes.");
  }

  if (noteCoverageCount > 0 && noteCoverageCount < slides.length) {
    warnings.push("Presenter note coverage is incomplete.");
  }

  if (daysSinceUpdate >= 30) {
    warnings.push("Deck has gone stale.");
  }

  if (slides.length >= 12) {
    warnings.push("Large deck should be reviewed for pacing.");
  }

  const recommendedAction = blockers.length
    ? blockers.some((item) => item.toLowerCase().includes("placeholder"))
      ? "finish_slides"
      : "repair_deck"
    : warnings.some((item) => item.toLowerCase().includes("stale"))
      ? "refresh_deck"
      : warnings.some((item) => item.toLowerCase().includes("notes"))
        ? "add_notes"
        : "monitor";

  return {
    isReady: blockers.length === 0,
    blockers,
    warnings,
    recommendedAction,
    deck: {
      id: deck.id,
      title: deck.title,
      status: deck.status,
      slideCount: slides.length,
      emptySlideCount,
      noteCoverageCount,
      duplicateOrderCount,
      daysSinceUpdate
    }
  };
}

export const showService = {
  listTemplates() {
    return [
      {
        id: "pitch",
        name: "Investor pitch",
        theme: "StepUp Pitch",
        slides: [
          { title: "Vision", layout: "TITLE_BODY", body: "<p>What problem we solve and why now.</p>", notes: "Open strong with mission." },
          { title: "Traction", layout: "METRICS", body: "<p>Revenue, usage, and customer proof.</p>", notes: "Use the latest numbers." },
          { title: "Roadmap", layout: "TITLE_BODY", body: "<p>What ships next and what expands moat.</p>", notes: "Close with execution confidence." }
        ]
      },
      {
        id: "review",
        name: "Quarterly review",
        theme: "StepUp Review",
        slides: [
          { title: "Quarter highlights", layout: "TITLE_BODY", body: "<p>Key wins, misses, and lessons.</p>", notes: "Anchor the narrative." },
          { title: "Operating metrics", layout: "METRICS", body: "<p>Finance, support, and delivery metrics.</p>", notes: "Show change vs last quarter." },
          { title: "Next quarter priorities", layout: "TITLE_BODY", body: "<p>Most important bets and owners.</p>", notes: "End with focus." }
        ]
      }
    ];
  },
  async getOpsQueue(session: RequestSession) {
    const decks = await db.showDeck.findMany({
      where: { tenantId: session.tenant.id },
      include: { slides: { orderBy: { sortOrder: "asc" } } },
      orderBy: { updatedAt: "desc" }
    });

    const items: ShowOpsItem[] = decks
      .map((deck: any) => {
        const readiness = buildDeckReadiness(deck);
        const reasons = [...readiness.blockers, ...readiness.warnings];

        if (!reasons.length) {
          return null;
        }

        const priority: ShowOpsItem["priority"] = readiness.blockers.length
          ? "critical"
          : readiness.warnings.some((item: string) => item.toLowerCase().includes("stale"))
            ? "high"
            : "medium";

        return {
          id: deck.id,
          title: deck.title,
          priority,
          reasons,
          recommendedAction: readiness.recommendedAction,
          updatedAt: deck.updatedAt,
          blockerCount: readiness.blockers.length,
          warningCount: readiness.warnings.length,
          status: deck.status
        };
      })
      .filter((item: ShowOpsItem | null): item is ShowOpsItem => Boolean(item));

    return {
      items,
      counts: {
        critical: items.filter((item: ShowOpsItem) => item.priority === "critical").length,
        high: items.filter((item: ShowOpsItem) => item.priority === "high").length,
        medium: items.filter((item: ShowOpsItem) => item.priority === "medium").length
      }
    };
  },
  async listDecks(session: RequestSession) {
    return db.showDeck.findMany({ where: { tenantId: session.tenant.id }, include: { slides: { orderBy: { sortOrder: "asc" } } }, orderBy: { updatedAt: "desc" } });
  },
  async getDeckReadiness(session: RequestSession, id: string) {
    const deck = await db.showDeck.findFirst({
      where: { id, tenantId: session.tenant.id },
      include: { slides: { orderBy: { sortOrder: "asc" } } }
    });
    if (!deck) throw new Error("Deck not found.");
    return buildDeckReadiness(deck);
  },
  async createDeck(session: RequestSession, input: CreateDeckInput) {
    const created = await db.showDeck.create({ data: { tenantId: session.tenant.id, createdBy: session.user.id, ...input } });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "show.deck.create", entityType: "show_deck", entityId: created.id } });
    return created;
  },
  async updateDeck(session: RequestSession, id: string, input: UpdateDeckInput) {
    const existing = await db.showDeck.findFirst({ where: { id, tenantId: session.tenant.id }, include: { slides: { orderBy: { sortOrder: "asc" } } } });
    if (!existing) throw new Error("Deck not found.");
    const readiness = buildDeckReadiness({
      ...existing,
      title: input.title ?? existing.title,
      description: input.description === undefined ? existing.description : input.description,
      theme: input.theme ?? existing.theme,
      status: input.status ?? existing.status,
      updatedAt: new Date().toISOString()
    });
    if ((input.status === "REVIEW" || input.status === "PUBLISHED") && readiness.blockers.length) {
      throw new Error(readiness.blockers[0]!);
    }
    const updated = await db.showDeck.update({ where: { id }, data: input });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "show.deck.update", entityType: "show_deck", entityId: updated.id } });
    return updated;
  },
  async exportDeck(session: RequestSession, id: string, format: "html" | "txt" | "json") {
    const deck = await db.showDeck.findFirst({
      where: { id, tenantId: session.tenant.id },
      include: { slides: { orderBy: { sortOrder: "asc" } } }
    });
    if (!deck) throw new Error("Deck not found.");

    if (format === "json") {
      return {
        fileName: `${deck.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "deck"}.json`,
        contentType: "application/json",
        body: JSON.stringify(deck, null, 2)
      };
    }

    if (format === "txt") {
      const text = [
        `${deck.title}`,
        deck.description ?? "",
        "",
        ...deck.slides.flatMap((slide: any, index: number) => [
          `${index + 1}. ${slide.title}`,
          toPlainText(slide.body ?? ""),
          slide.notes ? `Notes: ${slide.notes}` : "",
          ""
        ])
      ].join("\n");
      return {
        fileName: `${deck.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "deck"}.txt`,
        contentType: "text/plain; charset=utf-8",
        body: text
      };
    }

    const html = `<!doctype html><html><head><meta charset="utf-8"/><title>${deck.title}</title><style>
      body{font-family:Arial,sans-serif;background:#f6f1eb;color:#241812;padding:32px}
      .deck{max-width:980px;margin:0 auto;display:grid;gap:24px}
      .slide{background:#fff;padding:24px;border-radius:18px;border:1px solid #e1d2c2}
      .meta{color:#7e6c5e;font-size:14px}
    </style></head><body><div class="deck"><h1>${deck.title}</h1><p>${deck.description ?? ""}</p>${deck.slides
      .map((slide: any, index: number) => `<section class="slide"><div class="meta">Slide ${index + 1} · ${slide.layout}</div><h2>${slide.title}</h2>${slide.body ?? ""}${slide.notes ? `<p class="meta">Notes: ${slide.notes}</p>` : ""}</section>`)
      .join("")}</div></body></html>`;
    return {
      fileName: `${deck.title.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "deck"}.html`,
      contentType: "text/html; charset=utf-8",
      body: html
    };
  },
  async addSlide(session: RequestSession, input: AddSlideInput) {
    const deck = await db.showDeck.findFirst({ where: { id: input.deckId, tenantId: session.tenant.id }, include: { slides: { orderBy: { sortOrder: "desc" }, take: 1 } } });
    if (!deck) throw new Error("Deck not found.");
    if (deck.status === "PUBLISHED") throw new Error("Published decks must be moved back to review before adding slides.");
    const created = await db.showSlide.create({ data: { tenantId: session.tenant.id, deckId: deck.id, title: input.title, body: input.body, layout: input.layout, notes: input.notes, sortOrder: (deck.slides[0]?.sortOrder ?? -100) + 100 } });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "show.slide.create", entityType: "show_slide", entityId: created.id } });
    return created;
  },
  async updateSlide(session: RequestSession, id: string, input: UpdateSlideInput) {
    const existing = await db.showSlide.findFirst({
      where: { id, tenantId: session.tenant.id },
      include: { deck: { include: { slides: { orderBy: { sortOrder: "asc" } } } } }
    });
    if (!existing) throw new Error("Slide not found.");
    if (existing.deck.status === "PUBLISHED" && input.sortOrder === undefined) {
      throw new Error("Published decks must be moved back to review before editing slides.");
    }
    const updated = await db.showSlide.update({ where: { id }, data: input });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "show.slide.update", entityType: "show_slide", entityId: updated.id } });
    return updated;
  }
};
