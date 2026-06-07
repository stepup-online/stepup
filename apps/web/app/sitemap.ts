import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://stepup-online.net";

  const routes = [
    "",
    "/about",
    "/signup",
    "/press",
    "/contact",
    "/careers",
    "/docs",
    "/referrals",
    "/security",
    "/help",
    "/terms",
    "/pricing",
    "/hsn-codes",
    "/gst-invoice",
    "/live-chat",
    "/login",
    "/partners",
    "/privacy",
    "/blog/how-to-create-gst-invoice",
    "/blog/gst-invoice-format-india",
    "/tutorials",
    "/tutorials/getting-started",
    "/tutorials/configure-gst-settings",
    "/tutorials/mastering-invoicing",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date().toISOString().split("T")[0],
    changeFrequency: "weekly" as const,
    priority: route === "" ? 1 : 0.8,
  }));

  return routes;
}
