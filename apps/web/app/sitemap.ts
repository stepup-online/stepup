import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://stepup-online.net";

  const staticRoutes = [
    "",
    "/about",
    "/careers",
    "/contact",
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
    "/terms"
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: route === "" ? 1 : 0.8
  }));

  const blogRoutes = [
    "/blog/gst-invoice-format-india",
    "/blog/how-to-create-gst-invoice"
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.7
  }));

  return [...staticRoutes, ...blogRoutes];
}
