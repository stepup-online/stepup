import { MetadataRoute } from "next";

const BASE_URL = "https://stepup-online.net";
const MAX_POSTS = 100000;
const POSTS_PER_SITEMAP = 40000;

export async function generateSitemaps() {
  const totalSitemaps = Math.ceil((MAX_POSTS * 2) / POSTS_PER_SITEMAP);
  const sitemaps = [];
  for (let i = 0; i < totalSitemaps; i++) {
    sitemaps.push({ id: i });
  }
  return sitemaps;
}

export default async function sitemap({
  id,
}: {
  id: number;
}): Promise<MetadataRoute.Sitemap> {
  const start = id * POSTS_PER_SITEMAP;
  const end = Math.min((id + 1) * POSTS_PER_SITEMAP, MAX_POSTS * 2);

  const urls: MetadataRoute.Sitemap = [];

  for (let i = start; i < end; i++) {
    if (i < MAX_POSTS) {
      urls.push({
        url: `${BASE_URL}/blog/seo-blog-${i}`,
        lastModified: new Date(),
        changeFrequency: "weekly",
        priority: 0.8,
      });
    } else {
      const tutorialIndex = i - MAX_POSTS;
      urls.push({
        url: `${BASE_URL}/tutorials/seo-tutorial-${tutorialIndex}`,
        lastModified: new Date(),
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }
  }

  return urls;
}
