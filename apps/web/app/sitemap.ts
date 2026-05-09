import type { MetadataRoute } from 'next'

const BLOGS_PER_CHUNK = 25000;
const TUTORIALS_PER_CHUNK = 25000;
const TOTAL_CHUNKS = 3;

export function generateSitemaps() {
  return Array.from({ length: TOTAL_CHUNKS }, (_, i) => ({ id: i }));
}

export default function sitemap({
  id,
}: {
  id: number;
}): MetadataRoute.Sitemap {
  const startBlogId = id * BLOGS_PER_CHUNK;
  const startTutorialId = id * TUTORIALS_PER_CHUNK;

  const blogs = Array.from({ length: BLOGS_PER_CHUNK }, (_, i) => ({
    url: `https://stepup-online.net/blog/blog-${startBlogId + i}`,
    lastModified: new Date(),
  }));

  const tutorials = Array.from({ length: TUTORIALS_PER_CHUNK }, (_, i) => ({
    url: `https://stepup-online.net/tutorials/tutorial-${startTutorialId + i}`,
    lastModified: new Date(),
  }));

  return [...blogs, ...tutorials];
}
