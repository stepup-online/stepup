import { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://stepup-online.net";

  // In a real application, you would fetch dynamic routes from your database or CMS
  // For the scaffolding, we provide static base routes and indicate where dynamic ones go
  const routes = [
    "",
    "/about",
    "/blog",
    "/tutorials",
    "/pricing",
    "/contact",
    "/docs",
    "/workspace"
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date().toISOString().split("T")[0],
    changeFrequency: "daily" as const,
    priority: route === "" ? 1 : 0.8
  }));

  return routes;
}
