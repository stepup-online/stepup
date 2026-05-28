import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://stepup-online.net";
  const lastModified = new Date();

  // Core static routes for StepUp Platform
  const staticRoutes = [
    "",
    "/about",
    "/careers",
    "/contact",
    "/docs",
    "/help",
    "/pricing",
    "/privacy",
    "/security",
    "/terms",
    "/blog",
    "/press",
    "/partners",
    "/webinar",
    "/landing",
  ];

  return staticRoutes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified,
    changeFrequency: route === "" ? "daily" : "weekly",
    priority: route === "" ? 1 : 0.8,
  }));
}
