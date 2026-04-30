import { MetadataRoute } from 'next';
import { getPseoDataFromIndex, getTotalPseoPages } from '@/lib/pseo-engine';

// 3 URLs generated per iteration (blog, solutions, tutorials). Limit is 50k.
// Setting 15,000 permutations per sitemap chunk = 45,000 URLs per chunk.
const URLS_PER_SITEMAP = 15000;
const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://stepup-online.net';

export async function generateSitemaps() {
  const totalPages = getTotalPseoPages();
  const totalSitemaps = Math.ceil(totalPages / URLS_PER_SITEMAP);

  // +1 to account for the "static" sitemap root
  return Array.from({ length: totalSitemaps + 1 }, (_, i) => ({ id: i.toString() }));
}

export default async function sitemap({
  id,
}: {
  id: string;
}): Promise<MetadataRoute.Sitemap> {
  const sitemaps: MetadataRoute.Sitemap = [];
  const sitemapId = parseInt(id, 10);

  // Sitemap ID 0 contains static base paths
  if (sitemapId === 0) {
    sitemaps.push({
      url: BASE_URL,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    });

    sitemaps.push({
      url: `${BASE_URL}/about`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.8,
    });

    return sitemaps;
  }

  // Dynamic SEO pages sitemaps (ID >= 1)
  const chunkIndex = sitemapId - 1;
  const totalPages = getTotalPseoPages();

  const startIndex = chunkIndex * URLS_PER_SITEMAP;
  const endIndex = Math.min(startIndex + URLS_PER_SITEMAP, totalPages);

  for (let i = startIndex; i < endIndex; i++) {
    const data = getPseoDataFromIndex(i);
    if (data) {
      sitemaps.push({
        url: `${BASE_URL}/solutions/${data.slug}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.7,
      });
      sitemaps.push({
        url: `${BASE_URL}/tutorials/${data.slug}`,
        lastModified: new Date(),
        changeFrequency: 'monthly',
        priority: 0.6,
      });
      sitemaps.push({
        url: `${BASE_URL}/blog/${data.slug}`,
        lastModified: new Date(),
        changeFrequency: 'monthly',
        priority: 0.8,
      });
    }
  }

  return sitemaps;
}
