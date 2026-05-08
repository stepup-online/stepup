import { MetadataRoute } from 'next';

const BATCH_SIZE = 25000;
const TOTAL_ITEMS = 100000;
const TOTAL_BATCHES = TOTAL_ITEMS / BATCH_SIZE;

export function generateSitemaps() {
  const sitemaps = [];
  for (let i = 0; i < TOTAL_BATCHES; i++) {
    sitemaps.push({ id: i });
  }
  for (let i = 0; i < TOTAL_BATCHES; i++) {
    sitemaps.push({ id: i + TOTAL_BATCHES });
  }
  return sitemaps;
}

export default function sitemap({ id }: { id: number }): MetadataRoute.Sitemap {
  const baseUrl = 'https://stepup.com';
  const sitemap: MetadataRoute.Sitemap = [];

  if (id < TOTAL_BATCHES) {
    const start = id * BATCH_SIZE;
    for (let i = 0; i < BATCH_SIZE; i++) {
      sitemap.push({
        url: `${baseUrl}/blog/blog-${start + i}`,
        lastModified: new Date(),
      });
    }
  } else {
    const start = (id - TOTAL_BATCHES) * BATCH_SIZE;
    for (let i = 0; i < BATCH_SIZE; i++) {
      sitemap.push({
        url: `${baseUrl}/tutorials/tutorial-${start + i}`,
        lastModified: new Date(),
      });
    }
  }

  return sitemap;
}
