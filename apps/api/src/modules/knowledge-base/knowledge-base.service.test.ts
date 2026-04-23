import { describe, expect, it } from "vitest";
import { buildArticleInsights, normalizeHelpCenterTheme } from "./knowledge-base.service";

describe("knowledge base helpers", () => {
  it("normalizes help center theme from tenant config with defaults", () => {
    const theme = normalizeHelpCenterTheme({
      helpCenterTheme: {
        brandName: "Acme Help",
        primaryColor: "#123456",
        chatCtaLabel: "Talk to Acme"
      }
    });

    expect(theme.brandName).toBe("Acme Help");
    expect(theme.primaryColor).toBe("#123456");
    expect(theme.chatCtaLabel).toBe("Talk to Acme");
    expect(theme.heroTitle).toBeTruthy();
    expect(theme.supportLabel).toBeTruthy();
  });

  it("builds article insights with SEO score and related coverage", () => {
    const insights = buildArticleInsights(
      {
        id: "article_1",
        title: "How to recover failed subscription payments",
        summary: "Resolve payment retries, update cards, and recover failed renewals.",
        body: "word ".repeat(320),
        category: "Billing",
        tags: ["billing", "payments", "recovery"],
        status: "PUBLISHED",
        visibility: "PUBLIC",
        helpfulCount: 5,
        notHelpfulCount: 1,
        updatedAt: new Date().toISOString()
      },
      [
        {
          id: "article_2",
          title: "Update saved billing card",
          slug: "update-billing-card",
          summary: "Keep subscriptions active by updating the saved card.",
          body: "word ".repeat(180),
          category: "Billing",
          tags: ["billing", "payments"],
          status: "PUBLISHED",
          visibility: "PUBLIC",
          helpfulCount: 3,
          notHelpfulCount: 0,
          updatedAt: new Date().toISOString()
        }
      ]
    );

    expect(insights.seoScore).toBeGreaterThan(0);
    expect(insights.publicReady).toBe(true);
    expect(insights.relatedArticles).toHaveLength(1);
    expect(insights.readingMinutes).toBeGreaterThan(0);
  });
});
