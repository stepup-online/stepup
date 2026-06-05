import { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    "/",
    "/about",
    "/careers",
    "/contact",
    "/docs",
    "/help",
    "/login",
    "/pricing",
    "/privacy",
    "/security",
    "/signup",
    "/terms",
    "/blog",
    "/tutorials"
  ];

  return routes.map((route) => ({
    url: `https://stepup-online.net${route}`,
    lastModified: new Date(),
    changeFrequency: "daily",
    priority: route === "/" ? 1 : 0.8
  }));
}