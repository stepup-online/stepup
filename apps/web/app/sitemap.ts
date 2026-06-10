import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    "",
    "/about",
    "/careers",
    "/contact",
    "/docs",
    "/help",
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
    "/gst-invoice",
    "/hsn-codes",
    "/blog/how-to-create-gst-invoice",
    "/blog/gst-invoice-format-india"
  ];

  return routes.map((route) => ({
    url: `https://stepup-online.net${route}`,
    lastModified: new Date().toISOString(),
    changeFrequency: "weekly" as const,
    priority: route === "" ? 1 : 0.8
  }));
}
