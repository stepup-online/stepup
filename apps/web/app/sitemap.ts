import type { MetadataRoute } from 'next';

const TOTAL_URLS = 100000;
const URLS_PER_SITEMAP = 50000;

export async function generateSitemaps() {
  const numSitemaps = Math.ceil(TOTAL_URLS / URLS_PER_SITEMAP);
  return Array.from({ length: numSitemaps }, (_, i) => ({ id: i }));
}

export default async function sitemap({
  id,
}: {
  id: number;
}): Promise<MetadataRoute.Sitemap> {
  const start = id * URLS_PER_SITEMAP;
  const end = Math.min(start + URLS_PER_SITEMAP, TOTAL_URLS);

  const urls: MetadataRoute.Sitemap = [];
  for (let i = start + 1; i <= end; i++) {
    urls.push({
      url: `https://stepup.com/tutorials/tutorial-${i}`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    });
  }
  return urls;
}