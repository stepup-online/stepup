import type { MetadataRoute } from "next";
import { allUrls } from "../lib/pseo-engine";

const URLS_PER_SITEMAP = 40000;

export async function generateSitemaps() {
  const numSitemaps = Math.ceil(allUrls.length / URLS_PER_SITEMAP);
  return Array.from({ length: numSitemaps }, (_, i) => ({ id: i }));
}

export default async function sitemap({ id }: { id: number }): Promise<MetadataRoute.Sitemap> {
  const start = id * URLS_PER_SITEMAP;
  const end = start + URLS_PER_SITEMAP;

  const chunk = allUrls.slice(start, end);

  return chunk.map((url) => ({
    url: `https://stepup.com${url}`,
    lastModified: new Date().toISOString().split("T")[0],
    changeFrequency: "weekly",
    priority: 0.8
  }));
}
