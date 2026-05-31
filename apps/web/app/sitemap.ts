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
    "/press",
    "/pricing",
    "/privacy",
    "/referrals",
    "/security",
    "/signup",
    "/terms",
    "/workspace",
    "/tutorials",
    "/tutorials/getting-started-with-stepup",
  ];

  return staticRoutes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "weekly",
    priority: route === "" ? 1 : 0.8,
  }));
}
