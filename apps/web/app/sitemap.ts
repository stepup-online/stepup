import { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://stepup-online.net";

  const staticRoutes = [
    "",
    "/about",
    "/advertiser/create-ad",
    "/advertiser/dashboard",
    "/blog",
    "/blog/gst-invoice-format-india",
    "/blog/how-to-create-gst-invoice",
    "/tutorials",
    "/careers",
    "/contact",
    "/docs",
    "/gst-invoice",
    "/help",
    "/hsn-codes",
    "/live-chat",
    "/partners",
    "/press",
    "/pricing",
    "/privacy",
    "/referrals",
    "/security",
    "/terms",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: route === "" ? 1 : 0.8,
  }));

  return [...staticRoutes];
}
