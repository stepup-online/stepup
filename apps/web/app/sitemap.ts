import { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://stepup-online.net";

  // Base routes to index from our exploration
  const routes = [
    "",
    "/about",
    "/blog", // Base blog route
    "/tutorials", // Base tutorials route
    "/careers",
    "/contact",
    "/docs",
    "/gst-invoice",
    "/help",
    "/hsn-codes",
    "/live-chat",
    "/login",
    "/partners",
    "/press",
    "/pricing",
    "/privacy",
    "/referrals",
    "/security",
    "/signup",
    "/terms",
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" ? "daily" : "weekly",
    priority: route === "" ? 1 : 0.8,
  }));
}
