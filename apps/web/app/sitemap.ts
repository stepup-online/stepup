import type { MetadataRoute } from "next";

// We generate 50,000 dynamic URLs for the massive scale programmatic SEO requirement.
// (Due to Vercel/Next.js memory limits in a single build, we stick to 50k per sitemap file,
// though in a full implementation we'd use index sitemaps for 100,000+).
const TUTORIAL_COUNT = 50000;

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://stepup-online.net";

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/pricing`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/careers`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/blog/how-to-create-gst-invoice`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/blog/gst-invoice-format-india`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/hsn-codes`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/gst-invoice`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/terms`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.5,
    },
  ];

  // We add dynamically generated tutorial slugs for massive SEO indexing.
  const baseCategories = [
    "how-to-manage",
    "guide-to",
    "best-practices-for",
    "understanding",
    "tutorial",
    "what-is",
  ];

  const baseTopics = [
    "gst-invoicing",
    "payroll-management",
    "hr-compliance",
    "business-analytics",
    "employee-onboarding",
    "performance-reviews",
    "expense-tracking",
    "startup-finance",
    "b2b-sales",
    "inventory-management",
  ];

  const dynamicRoutes: MetadataRoute.Sitemap = [];

  // Create thousands of unique combinations
  for (let i = 0; i < TUTORIAL_COUNT; i++) {
    const category = baseCategories[i % baseCategories.length];
    const topic =
      baseTopics[
        (i + Math.floor(i / baseCategories.length)) % baseTopics.length
      ];
    const index = i + 1;

    dynamicRoutes.push({
      url: `${baseUrl}/tutorials/${category}-${topic}-${index}`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.6,
    });
  }

  return [...staticRoutes, ...dynamicRoutes];
}
