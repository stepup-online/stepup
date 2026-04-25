import type { MetadataRoute } from "next";
import { industries, roles, competitors } from "../lib/pseo-engine";

const URLS_PER_SITEMAP = 50000;
const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://stepup.com";

// Calculate total URLs
// Blog: 50 * 50 * 40 = 100,000
// Tutorials: 100,000
// Solutions: 100,000
// Total = 300,000
// Chunks needed: Math.ceil(300,000 / 50,000) = 6

export async function generateSitemaps() {
  const totalUrls = industries.length * roles.length * competitors.length * 3;
  const numSitemaps = Math.ceil(totalUrls / URLS_PER_SITEMAP);

  return Array.from({ length: numSitemaps }, (_, i) => ({ id: i }));
}

export default async function sitemap({
  id
}: {
  id: number;
}): Promise<MetadataRoute.Sitemap> {
  const startIdx = id * URLS_PER_SITEMAP;
  const endIdx = startIdx + URLS_PER_SITEMAP;

  const urls: MetadataRoute.Sitemap = [];
  let currentIdx = 0;

  // We lazily generate the URLs to avoid keeping all 300,000 in memory
  for (const i of industries) {
    for (const r of roles) {
      for (const c of competitors) {
        const slug = `ultimate-guide-for-${r}-in-${i}-to-switch-from-${c}`;

        // Check Blog
        if (currentIdx >= startIdx && currentIdx < endIdx) {
          urls.push({
            url: `${BASE_URL}/blog/${slug}`,
            lastModified: new Date(),
            changeFrequency: "monthly",
            priority: 0.7
          });
        }
        currentIdx++;

        // Check Tutorials
        if (currentIdx >= startIdx && currentIdx < endIdx) {
          urls.push({
            url: `${BASE_URL}/tutorials/${slug}`,
            lastModified: new Date(),
            changeFrequency: "monthly",
            priority: 0.7
          });
        }
        currentIdx++;

        // Check Solutions
        if (currentIdx >= startIdx && currentIdx < endIdx) {
          urls.push({
            url: `${BASE_URL}/solutions/${slug}`,
            lastModified: new Date(),
            changeFrequency: "monthly",
            priority: 0.8
          });
        }
        currentIdx++;

        if (currentIdx >= endIdx) {
          return urls;
        }
      }
    }
  }

  return urls;
}
