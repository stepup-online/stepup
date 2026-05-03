import { MetadataRoute } from 'next';
import { getAllSlugs } from '../lib/seo';

// 160,000 total slugs.
// 50,000 limit per sitemap.
const SITEMAP_LIMIT = 40000;

export async function generateSitemaps() {
  const slugs = getAllSlugs();
  const numSitemaps = Math.ceil(slugs.length / SITEMAP_LIMIT);

  const sitemaps = [];
  for (let i = 0; i < numSitemaps; i++) {
    sitemaps.push({ id: i });
  }

  return sitemaps;
}

export default async function sitemap({ id }: { id: number }): Promise<MetadataRoute.Sitemap> {
  const slugs = getAllSlugs();

  const start = id * SITEMAP_LIMIT;
  const end = Math.min((id + 1) * SITEMAP_LIMIT, slugs.length);

  const chunk = slugs.slice(start, end);

  return chunk.map((slug) => ({
    url: `https://stepup.com/blog/${slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly',
    priority: 0.8,
  }));
}
