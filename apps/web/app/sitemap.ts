import { MetadataRoute } from 'next';

export async function generateSitemaps() {
  const totalItems = 100000;
  const itemsPerSitemap = 25000;
  const sitemapCount = Math.ceil((totalItems * 2) / itemsPerSitemap);

  return Array.from({ length: sitemapCount }, (_, i) => ({ id: i }));
}

export default async function sitemap({ id }: { id: number }): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const itemsPerSitemap = 25000;

  const start = id * itemsPerSitemap;
  const end = start + itemsPerSitemap;

  const entries: MetadataRoute.Sitemap = [];

  for (let i = start; i < end; i++) {
    const isBlog = i % 2 === 0;
    const itemIndex = Math.floor(i / 2);

    if (isBlog) {
      entries.push({
        url: `${baseUrl}/blog/seo-post-${itemIndex}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    } else {
      entries.push({
        url: `${baseUrl}/tutorial/seo-tutorial-${itemIndex}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  }

  return entries;
}
