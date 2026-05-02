import { MetadataRoute } from "next";
import { TOTAL_PAGES, getSlug } from "../lib/seo-data";

const URLS_PER_SITEMAP = 50000;
const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://stepup.com";

export async function generateSitemaps() {
  const numSitemaps = Math.ceil(TOTAL_PAGES / URLS_PER_SITEMAP);
  return Array.from({ length: numSitemaps }, (_, i) => ({ id: i }));
}

export default async function sitemap({
  id,
}: {
  id: number;
}): Promise<MetadataRoute.Sitemap> {
  const start = id * URLS_PER_SITEMAP;
  const end = Math.min(start + URLS_PER_SITEMAP, TOTAL_PAGES);
  const urls: MetadataRoute.Sitemap = [];

  for (let i = start; i < end; i++) {
    urls.push({
      url: `${BASE_URL}/blog/${getSlug(i)}`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  // If we're at the very end and there's room, add some main static pages, or just put them on a new sitemap
  // Let's just avoid exceeding 50,000 URLs total per file.
  if (id === 0 && urls.length > 49990) {
     urls.splice(0, 3);
  }

  // Adding other static pages in the first sitemap
  if (id === 0) {
    urls.unshift(
      { url: BASE_URL, lastModified: new Date(), changeFrequency: "daily", priority: 1.0 },
      { url: `${BASE_URL}/pricing`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.8 },
      { url: `${BASE_URL}/contact`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.5 }
    );
  }

  return urls;
}
