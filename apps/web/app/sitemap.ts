import { MetadataRoute } from "next";
import { totalPermutations, getSlugByIndex } from "../lib/seo-data";

const CHUNK_SIZE = 40000;
const TOTAL_CHUNKS = Math.ceil(totalPermutations / CHUNK_SIZE);
const BASE_URL = "https://stepup-online.net";

export async function generateSitemaps() {
  const sitemaps = [{ id: "static" }];

  for (let i = 0; i < TOTAL_CHUNKS; i++) {
    sitemaps.push({ id: `tutorials-${i}` });
  }

  return sitemaps;
}

export default async function sitemap({
  id
}: {
  id: string;
}): Promise<MetadataRoute.Sitemap> {
  if (id === "static") {
    return [
      {
        url: BASE_URL,
        lastModified: new Date(),
        changeFrequency: "weekly",
        priority: 1,
      },
      {
        url: `${BASE_URL}/pricing`,
        lastModified: new Date(),
        changeFrequency: "weekly",
        priority: 0.9,
      },
      {
        url: `${BASE_URL}/about`,
        lastModified: new Date(),
        changeFrequency: "monthly",
        priority: 0.8,
      },
      {
        url: `${BASE_URL}/contact`,
        lastModified: new Date(),
        changeFrequency: "yearly",
        priority: 0.5,
      },
      {
        url: `${BASE_URL}/hsn-codes`,
        lastModified: new Date(),
        changeFrequency: "monthly",
        priority: 0.8,
      },
      {
        url: `${BASE_URL}/blog/gst-invoice-format-india`,
        lastModified: new Date(),
        changeFrequency: "monthly",
        priority: 0.8,
      },
      {
        url: `${BASE_URL}/blog/how-to-create-gst-invoice`,
        lastModified: new Date(),
        changeFrequency: "monthly",
        priority: 0.8,
      }
    ];
  }

  if (id.startsWith("tutorials-")) {
    const chunkIndex = parseInt(id.replace("tutorials-", ""), 10);
    const start = chunkIndex * CHUNK_SIZE;
    const end = Math.min(start + CHUNK_SIZE, totalPermutations);

    const urls: MetadataRoute.Sitemap = [];

    for (let i = start; i < end; i++) {
      urls.push({
        url: `${BASE_URL}/tutorials/${getSlugByIndex(i)}`,
        lastModified: new Date(),
        changeFrequency: "monthly",
        priority: 0.6,
      });
    }

    return urls;
  }

  return [];
}
