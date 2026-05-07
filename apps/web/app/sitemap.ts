import { MetadataRoute } from 'next';

const BATCH_SIZE = 50000;
const TOTAL_URLS = 200000;
const NUMBER_OF_SITEMAPS = Math.ceil(TOTAL_URLS / BATCH_SIZE);

export function generateSitemaps() {
  return Array.from({ length: NUMBER_OF_SITEMAPS }, (_, i) => ({ id: i }));
}

export default function sitemap({ id }: { id: number }): MetadataRoute.Sitemap {
  const start = id * BATCH_SIZE;
  const end = Math.min((id + 1) * BATCH_SIZE, TOTAL_URLS);

  const urls: MetadataRoute.Sitemap = [];

  for (let i = start; i < end; i++) {
    if (i < 100000) {
      urls.push({
        url: `https://stepup.com/blogs/${i}`,
        lastModified: new Date(),
      });
    } else {
      const tutorialId = i - 100000;
      urls.push({
        url: `https://stepup.com/tutorials/${tutorialId}`,
        lastModified: new Date(),
      });
    }
  }

  return urls;
}
