import { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://stepup-online.net";

  const staticRoutes = [
    "",
    "/about",
    "/careers",
    "/contact",
    "/docs",
    "/gst-invoice",
    "/help",
    "/hsn-codes",
    "/live-chat",
    "/login",
    "/partners",
    "/blog/gst-invoice-format-india",
    "/blog/how-to-create-gst-invoice",
    "/blog/understanding-hsn-codes",
    "/blog/top-invoicing-mistakes",
    "/blog/why-digital-invoicing"
  ];

  return staticRoutes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: route === "" ? 1 : (route.startsWith("/blog") ? 0.7 : 0.8),
  }));
}
