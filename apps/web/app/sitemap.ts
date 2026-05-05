import { MetadataRoute } from 'next';

const URLS_PER_SITEMAP = 50000;
const TOTAL_BLOGS = 50000;
const TOTAL_TUTORIALS = 50000;
const TOTAL_PAGES = TOTAL_BLOGS + TOTAL_TUTORIALS;

export async function generateSitemaps() {
  const chunks = Math.ceil(TOTAL_PAGES / URLS_PER_SITEMAP);
  return Array.from({ length: chunks }, (_, i) => ({ id: i }));
}

export default async function sitemap({ id }: { id: number }): Promise<MetadataRoute.Sitemap> {
  const start = id * URLS_PER_SITEMAP;
  const end = Math.min(start + URLS_PER_SITEMAP, TOTAL_PAGES);

  const entries: MetadataRoute.Sitemap = [];

  for (let i = start; i < end; i++) {
    if (i < TOTAL_BLOGS) {
      const blogId = i + 1;
      entries.push({
        url: `https://stepup.com/blog/blog-${blogId}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    } else {
      const tutorialId = (i - TOTAL_BLOGS) + 1;
      entries.push({
        url: `https://stepup.com/tutorial/tutorial-${tutorialId}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  }

  return entries;
}
