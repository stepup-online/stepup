import { MetadataRoute } from 'next';
import { generateAllSlugs } from '../lib/seo-slugs';

// Next.js sitemap limit is 50,000 URLs per file
const SITEMAP_LIMIT = 50000;

export async function generateSitemaps() {
  const allSlugs = generateAllSlugs();
  const numberOfSitemaps = Math.ceil(allSlugs.length / SITEMAP_LIMIT);

  return Array.from({ length: numberOfSitemaps }, (_, i) => ({
    id: i,
  }));
}

export default async function sitemap({ id }: { id: number }): Promise<MetadataRoute.Sitemap> {
  const allSlugs = generateAllSlugs();

  const start = id * SITEMAP_LIMIT;
  const end = start + SITEMAP_LIMIT;
  const slugsForSitemap = allSlugs.slice(start, end);

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://stepup-online.net';

  return slugsForSitemap.map((slug) => ({
    url: `${baseUrl}/blog/${slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly',
    priority: 0.8,
  }));
}
