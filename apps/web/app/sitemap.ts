import { MetadataRoute } from 'next';
import { getPseoSlugs } from '../lib/pseo-engine';

const BASE_URL = 'https://stepup.com';

export async function generateSitemaps() {
  const slugs = Array.from(new Set(getPseoSlugs()));
  const chunkCount = Math.ceil(slugs.length / 50000);
  return Array.from({ length: chunkCount }, (_, i) => ({ id: i }));
}

export default async function sitemap({ id }: { id: number }): Promise<MetadataRoute.Sitemap> {
  const slugs = Array.from(new Set(getPseoSlugs()));
  const start = id * 50000;
  const chunk = slugs.slice(start, start + 50000);

  return chunk.map((slug) => ({
    url: `${BASE_URL}${slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly',
    priority: 0.8,
  }));
}
