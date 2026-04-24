import { MetadataRoute } from "next";
import { generateSitemapUrls } from "../lib/pseo-engine";

export async function generateSitemaps() {
  const totalUrls = 100000;
  const urlsPerSitemap = 50000;
  const numberOfSitemaps = Math.ceil(totalUrls / urlsPerSitemap);
  return Array.from({ length: numberOfSitemaps }).map((_, id) => ({ id }));
}

export default function sitemap({ id }: { id: number }): MetadataRoute.Sitemap {
  const urls = generateSitemapUrls();
  const start = id * 50000;
  const end = start + 50000;
  return urls.slice(start, end);
}
