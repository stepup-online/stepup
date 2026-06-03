import { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://stepup-online.net";

  // Core static paths ensuring grounding and no hallunicated URLs
  const corePaths = [
    "",
    "/about",
    "/contact",
    "/docs",
    "/help",
    "/pricing",
    "/privacy",
    "/security",
    "/terms",
    "/careers",
    "/press",
    "/partners",
    "/blog",
    "/tutorials",
  ];

  return corePaths.map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: new Date(),
    changeFrequency: path === "" ? "daily" : "weekly",
    priority: path === "" ? 1 : 0.8,
  }));
}
