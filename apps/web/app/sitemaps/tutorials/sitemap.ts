import { MetadataRoute } from 'next';
import { getSitemapIdsForSection, getUrlsForSitemapId } from '@/lib/pseo-engine';

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://stepup.com';

export async function generateSitemaps() {
  return getSitemapIdsForSection();
}

export default async function sitemap({ id }: { id: number }): Promise<MetadataRoute.Sitemap> {
  const urls = getUrlsForSitemapId(id, 'tutorials');

  return urls.map(url => ({
    url: `${BASE_URL}${url}`,
    lastModified: new Date().toISOString(),
    changeFrequency: 'weekly',
    priority: 0.7,
  }));
}
