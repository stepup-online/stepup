import type { MetadataRoute } from "next";

const BASE_URL = "https://stepup-online.net";
const TUTORIALS_PER_SITEMAP = 10000;
const TOTAL_TUTORIALS = 100000;

export async function generateSitemaps() {
  const numSitemaps = Math.ceil(TOTAL_TUTORIALS / TUTORIALS_PER_SITEMAP);
  return Array.from({ length: numSitemaps }, (_, i) => ({ id: i }));
}

export default function sitemap({ id }: { id: number }): MetadataRoute.Sitemap {
  // Base URLs only in the first sitemap chunk
  const baseUrls: MetadataRoute.Sitemap =
    id === 0
      ? [
          {
            url: `${BASE_URL}/`,
            lastModified: new Date(),
            changeFrequency: "daily",
            priority: 1,
          },
          {
            url: `${BASE_URL}/blog/gst-invoice-format-india`,
            lastModified: new Date(),
            changeFrequency: "weekly",
            priority: 0.8,
          },
          {
            url: `${BASE_URL}/blog/how-to-create-gst-invoice`,
            lastModified: new Date(),
            changeFrequency: "weekly",
            priority: 0.8,
          },
          {
            url: `${BASE_URL}/pricing`,
            lastModified: new Date(),
            changeFrequency: "monthly",
            priority: 0.9,
          },
          {
            url: `${BASE_URL}/about`,
            lastModified: new Date(),
            changeFrequency: "monthly",
            priority: 0.7,
          },
          {
            url: `${BASE_URL}/contact`,
            lastModified: new Date(),
            changeFrequency: "monthly",
            priority: 0.7,
          },
        ]
      : [];

  const startId = id * TUTORIALS_PER_SITEMAP;
  const endId = Math.min((id + 1) * TUTORIALS_PER_SITEMAP, TOTAL_TUTORIALS);

  const tutorialUrls: MetadataRoute.Sitemap = [];
  for (let i = startId; i < endId; i++) {
    tutorialUrls.push({
      url: `${BASE_URL}/tutorials/how-to-use-feature-${i + 1}`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.6,
    });
  }

  return [...baseUrls, ...tutorialUrls];
}
