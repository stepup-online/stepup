import { MetadataRoute } from 'next';

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || 'https://stepup.com';
const URLS_PER_SITEMAP = 50000;
const TOTAL_BLOGS = 100000;
const TOTAL_TUTORIALS = 100000;

export async function generateSitemaps() {
  // We have 200,000 URLs total. We need 4 sitemaps of 50,000 each.
  // ids: 0, 1, 2, 3
  return [{ id: 0 }, { id: 1 }, { id: 2 }, { id: 3 }];
}

export default async function sitemap({ id }: { id: number }): Promise<MetadataRoute.Sitemap> {
  const sitemapUrls: MetadataRoute.Sitemap = [];

  if (id === 0) {
    // Blogs 1 to 50000
    for (let i = 1; i <= URLS_PER_SITEMAP; i++) {
      sitemapUrls.push({
        url: `${BASE_URL}/blog/seo-blog-${i}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  } else if (id === 1) {
    // Blogs 50001 to 100000
    for (let i = URLS_PER_SITEMAP + 1; i <= TOTAL_BLOGS; i++) {
      sitemapUrls.push({
        url: `${BASE_URL}/blog/seo-blog-${i}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  } else if (id === 2) {
    // Tutorials 1 to 50000
    for (let i = 1; i <= URLS_PER_SITEMAP; i++) {
      sitemapUrls.push({
        url: `${BASE_URL}/tutorials/seo-tutorial-${i}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  } else if (id === 3) {
    // Tutorials 50001 to 100000
    for (let i = URLS_PER_SITEMAP + 1; i <= TOTAL_TUTORIALS; i++) {
      sitemapUrls.push({
        url: `${BASE_URL}/tutorials/seo-tutorial-${i}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  }

  return sitemapUrls;
}
