import { MetadataRoute } from 'next';
import { generateAllSlugs } from '@/lib/pseo-engine';

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://stepup.com';
const URLS_PER_SITEMAP = 50000;

export async function generateSitemaps() {
  const allSlugs = generateAllSlugs();
  const numSitemaps = Math.ceil(allSlugs.length / URLS_PER_SITEMAP);

  return Array.from({ length: numSitemaps }, (_, i) => ({ id: i }));
}

export default async function sitemap({ id }: { id: number }): Promise<MetadataRoute.Sitemap> {
  const allSlugs = generateAllSlugs();
  const start = id * URLS_PER_SITEMAP;
  const end = start + URLS_PER_SITEMAP;
  const slugsForSitemap = allSlugs.slice(start, end);

  return slugsForSitemap.map((slug) => ({
    url: `${BASE_URL}${slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }));
}
