import { MetadataRoute } from 'next'

const BASE_URL = 'https://stepup.com'
const ITEMS_PER_SITEMAP = 50000
const TOTAL_BLOGS = 100000
const TOTAL_TUTORIALS = 100000

export async function generateSitemaps() {
  return [{ id: 0 }, { id: 1 }, { id: 2 }, { id: 3 }]
}

export default async function sitemap({ id }: { id: number }): Promise<MetadataRoute.Sitemap> {
  const urls: MetadataRoute.Sitemap = []

  const start = id * ITEMS_PER_SITEMAP
  const end = start + ITEMS_PER_SITEMAP

  for (let i = start; i < end; i++) {
    if (i < TOTAL_BLOGS) {
      const blogId = i + 1;
      urls.push({
        url: `${BASE_URL}/blog/seo-blog-${blogId}`,
        lastModified: new Date().toISOString(),
        changeFrequency: 'weekly',
        priority: 0.7,
      })
    } else if (i < TOTAL_BLOGS + TOTAL_TUTORIALS) {
      const tutorialId = i - TOTAL_BLOGS + 1;
      urls.push({
        url: `${BASE_URL}/tutorial/seo-tutorial-${tutorialId}`,
        lastModified: new Date().toISOString(),
        changeFrequency: 'weekly',
        priority: 0.7,
      })
    }
  }

  return urls
}
