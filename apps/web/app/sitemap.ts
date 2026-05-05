import { MetadataRoute } from 'next';

export async function generateSitemaps() {
  return [{ id: 0 }, { id: 1 }, { id: 2 }, { id: 3 }];
}

export default async function sitemap({ id }: { id: number }): Promise<MetadataRoute.Sitemap> {
  const urls: MetadataRoute.Sitemap = [];
  const start = id * 50000;

  for (let i = 1; i <= 50000; i++) {
    const globalIndex = start + i;
    if (globalIndex <= 100000) {
      urls.push({
        url: `https://stepup-online.net/blog/blog-${globalIndex}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    } else if (globalIndex <= 200000) {
      const tutorialId = globalIndex - 100000;
      urls.push({
        url: `https://stepup-online.net/tutorials/tutorial-${tutorialId}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  }

  return urls;
}
