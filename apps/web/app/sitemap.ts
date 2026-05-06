import { MetadataRoute } from 'next';

const BASE_URL = 'https://stepup-online.net';
const ITEMS_PER_SITEMAP = 25000;
const TOTAL_ITEMS = 100000; // Total items of each type (blogs, tutorials)

export async function generateSitemaps() {
  const sitemaps = [];
  const totalSitemapsPerType = Math.ceil(TOTAL_ITEMS / ITEMS_PER_SITEMAP);

  for (let i = 0; i < totalSitemapsPerType; i++) {
    sitemaps.push({ id: i });
  }

  return sitemaps;
}

export default async function sitemap({
  id,
}: {
  id: number;
}): Promise<MetadataRoute.Sitemap> {
  const sitemap: MetadataRoute.Sitemap = [];

  const start = id * ITEMS_PER_SITEMAP;
  const end = Math.min((id + 1) * ITEMS_PER_SITEMAP, TOTAL_ITEMS);

  // Generate URLs for blogs
  for (let i = start; i < end; i++) {
    sitemap.push({
      url: `${BASE_URL}/blog/seo-blog-${i}`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    });
  }

  // Generate URLs for tutorials
  for (let i = start; i < end; i++) {
    sitemap.push({
      url: `${BASE_URL}/tutorials/tutorial-${i}`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    });
  }

  return sitemap;
}
