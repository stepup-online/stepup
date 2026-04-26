import { MetadataRoute } from 'next';
import { getSitemapUrls, TOTAL_URLS } from '../lib/pseo-engine';

const CHUNK_SIZE = 40000;

export async function generateSitemaps() {
  const numberOfSitemaps = Math.ceil(TOTAL_URLS / CHUNK_SIZE);
  return Array.from({ length: numberOfSitemaps }, (_, i) => ({ id: i }));
}

export default async function sitemap({ id }: { id: number }): Promise<MetadataRoute.Sitemap> {
  const start = id * CHUNK_SIZE;
  const end = start + CHUNK_SIZE;

  const dynamicUrls = getSitemapUrls(start, end);

  // If this is the first sitemap chunk, prepend static routes
  if (id === 0) {
    const staticUrls: MetadataRoute.Sitemap = [
      {
        url: 'https://stepup-online.net',
        lastModified: new Date(),
        changeFrequency: 'daily',
        priority: 1,
      },
      {
        url: 'https://stepup-online.net/pricing',
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.9,
      },
      {
        url: 'https://stepup-online.net/about',
        lastModified: new Date(),
        changeFrequency: 'monthly',
        priority: 0.8,
      },
      {
        url: 'https://stepup-online.net/contact',
        lastModified: new Date(),
        changeFrequency: 'monthly',
        priority: 0.8,
      }
    ];
    return [...staticUrls, ...dynamicUrls];
  }

  return dynamicUrls;
}
