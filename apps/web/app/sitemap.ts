import { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://stepup-online.net";

  // Core static public routes
  const routes = [
    "",
    "/about",
    "/careers",
    "/contact",
    "/docs",
    "/help",
    "/pricing",
    "/privacy",
    "/terms",
    "/security",
    "/partners",
    "/press",
    "/signup",
    "/login",
    "/blog",
    "/tutorials",
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "weekly",
    priority: route === "" ? 1 : 0.8,
  }));
}
