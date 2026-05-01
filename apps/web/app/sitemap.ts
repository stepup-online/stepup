import type { MetadataRoute } from "next";

const CHUNK_SIZE = 50000;
const TOTAL_URLS = 200000;

export async function generateSitemaps() {
  const numChunks = Math.ceil(TOTAL_URLS / CHUNK_SIZE);
  return Array.from({ length: numChunks }).map((_, i) => ({ id: i }));
}

export default function sitemap({ id }: { id: number }): MetadataRoute.Sitemap {
  const start = id * CHUNK_SIZE;
  const end = Math.min(start + CHUNK_SIZE, TOTAL_URLS);

  const urls: MetadataRoute.Sitemap = [];

  for (let i = start; i < end; i++) {
    if (i < 100000) {
      urls.push({
        url: `https://stepup-online.net/blog/programmatic-seo-blog-${i + 1}`,
      });
    } else {
      urls.push({
        url: `https://stepup-online.net/tutorials/programmatic-seo-tutorial-${i - 100000 + 1}`,
      });
    }
  }

  return urls;
}
