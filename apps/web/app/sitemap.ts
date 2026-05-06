import { MetadataRoute } from 'next';

const BASE_URL = 'https://stepup.com';

const URLS_PER_SITEMAP = 50000;
// We want to generate roughly 100,000+ blogs and tutorials. Let's say 2 sitemaps for blogs, 2 for tutorials
const TOTAL_SITEMAPS = 4;

export async function generateSitemaps() {
  return Array.from({ length: TOTAL_SITEMAPS }, (_, i) => ({ id: i }));
}

export default async function sitemap({
  id,
}: {
  id: number;
}): Promise<MetadataRoute.Sitemap> {
  // Add static pages in the first sitemap
  const staticPages = id === 0 ? [
    { url: BASE_URL, lastModified: new Date(), changeFrequency: 'daily' as const, priority: 1 },
    { url: `${BASE_URL}/about`, lastModified: new Date(), changeFrequency: 'monthly' as const, priority: 0.8 },
    { url: `${BASE_URL}/pricing`, lastModified: new Date(), changeFrequency: 'monthly' as const, priority: 0.8 },
    { url: `${BASE_URL}/contact`, lastModified: new Date(), changeFrequency: 'monthly' as const, priority: 0.8 },
  ] : [];

  const type = id < 2 ? 'blog' : 'tutorial';
  const prefix = id < 2 ? 'post' : 'tutorial';
  const localId = id % 2; // 0 or 1

  const start = localId * URLS_PER_SITEMAP;
  const end = (localId + 1) * URLS_PER_SITEMAP;

  // Generate 50,000 programmatic URLs per sitemap
  const dynamicPages = Array.from({ length: end - start }, (_, i) => {
    const itemIndex = start + i;
    return {
      url: `${BASE_URL}/${type}/${prefix}-${itemIndex}`,
      lastModified: new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    };
  });

  return [...staticPages, ...dynamicPages];
}
