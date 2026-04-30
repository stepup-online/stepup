import { generateTutorialSlugs } from '@/lib/pseo-engine';
import { MetadataRoute } from 'next';

const MAX_URLS_PER_SITEMAP = 50000;

export async function generateSitemaps() {
  const slugs = generateTutorialSlugs();
  const totalSitemaps = Math.ceil(slugs.length / MAX_URLS_PER_SITEMAP);

  return Array.from({ length: totalSitemaps }, (_, i) => ({ id: i }));
}

export default async function sitemap({
  id,
}: {
  id: number;
}): Promise<MetadataRoute.Sitemap> {
  const slugs = generateTutorialSlugs();
  const start = id * MAX_URLS_PER_SITEMAP;
  const end = start + MAX_URLS_PER_SITEMAP;
  const sitemapSlugs = slugs.slice(start, end);

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://stepup.com';

  return sitemapSlugs.map((slug) => ({
    url: `${baseUrl}/tutorials/${slug}`,
    lastModified: new Date(),
    changeFrequency: 'monthly',
    priority: 0.7,
  }));
}
