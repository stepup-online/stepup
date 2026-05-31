import { MetadataRoute } from "next";

const baseUrl = "https://stepup-online.net";

export default function sitemap(): MetadataRoute.Sitemap {
  // Use core static routes to avoid hardcoding large lists
  const routes = [
    "/",
    "/about",
    "/admin",
    "/advertiser",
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
    "/workspace",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: route === "/" ? 1 : 0.8,
  }));

  return routes;
}
