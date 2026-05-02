import { MetadataRoute } from "next";
import { getSeoPostByIndex, TOTAL_POSTS } from "../lib/seo-data";

const CHUNK_SIZE = 40000;

export async function generateSitemaps() {
  const chunks = Math.ceil(TOTAL_POSTS / CHUNK_SIZE);
  return Array.from({ length: chunks }, (_, i) => ({ id: i }));
}

export default function sitemap({ id }: { id: number }): MetadataRoute.Sitemap {
  const start = id * CHUNK_SIZE;
  const end = Math.min((id + 1) * CHUNK_SIZE, TOTAL_POSTS);

  const urls: MetadataRoute.Sitemap = [];

  for (let i = start; i < end; i++) {
    const post = getSeoPostByIndex(i);
    urls.push({
      url: `https://stepup.dev/tutorials/${post.slug}`,
      lastModified: new Date().toISOString(),
      changeFrequency: "weekly",
      priority: 0.8
    });
  }

  return urls;
}
