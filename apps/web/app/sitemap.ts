import { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://stepup-online.net";

  // Programmatic SEO foundation for dynamic sitemaps
  const staticRoutes = [
    "",
    "/blog",
    "/tutorials",
    "/about",
    "/pricing",
    "/contact"
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "daily" as const,
    priority: route === "" ? 1 : 0.8
  }));

  return [...staticRoutes];
}
