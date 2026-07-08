import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://stepup-online.net";

  const routes = [
    "",
    "/about",
    "/contact",
    "/blog/gst-invoice-format-india",
    "/blog/how-to-create-gst-invoice"
  ];

  const staticPages = routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date().toISOString().split("T")[0],
    changeFrequency: "weekly" as const,
    priority: route === "" ? 1 : 0.8
  }));

  const tutorialSlugs = [
    "getting-started-with-stepup",
    "advanced-gst-invoicing",
    "managing-your-inventory",
    "automating-workflows",
    "understanding-analytics"
  ];

  const tutorialPages = tutorialSlugs.map((slug) => ({
    url: `${baseUrl}/tutorials/${slug}`,
    lastModified: new Date().toISOString().split("T")[0],
    changeFrequency: "monthly" as const,
    priority: 0.7
  }));

  const blogSlugs = [
    "how-to-scale-your-business",
    "understanding-tax-compliance",
    "the-future-of-automation"
  ];

  const blogPages = blogSlugs.map((slug) => ({
    url: `${baseUrl}/blog/${slug}`,
    lastModified: new Date().toISOString().split("T")[0],
    changeFrequency: "monthly" as const,
    priority: 0.7
  }));

  return [...staticPages, ...tutorialPages, ...blogPages];
}
