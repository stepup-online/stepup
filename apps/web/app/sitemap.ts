import type { MetadataRoute } from "next";

const URLS_PER_SITEMAP = 50000;
const TOTAL_TUTORIALS = 100000;

export async function generateSitemaps() {
  const numberOfSitemaps = Math.ceil(TOTAL_TUTORIALS / URLS_PER_SITEMAP);
  return Array.from({ length: numberOfSitemaps }, (_, i) => ({ id: i }));
}

export default async function sitemap({
  id,
}: {
  id: number;
}): Promise<MetadataRoute.Sitemap> {
  // Main URLs in the first sitemap
  const mainUrls: MetadataRoute.Sitemap = id === 0 ? [
    {
      url: "https://stepup-online.net",
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: "https://stepup-online.net/blog/how-to-create-gst-invoice",
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: "https://stepup-online.net/blog/gst-invoice-format-india",
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
  ] : [];

  const start = id * URLS_PER_SITEMAP;
  const end = Math.min(start + URLS_PER_SITEMAP, TOTAL_TUTORIALS);

  const tutorialUrls: MetadataRoute.Sitemap = Array.from({ length: end - start }, (_, i) => {
    const tutorialId = start + i + 1;
    return {
      url: `https://stepup-online.net/tutorials/tutorial-${tutorialId}`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.5,
    };
  });

  return [...mainUrls, ...tutorialUrls];
}
