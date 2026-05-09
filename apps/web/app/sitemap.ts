import type { MetadataRoute } from "next";

export async function generateSitemaps() {
  return [{ id: 0 }, { id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }];
}

export default async function sitemap({
  id,
}: {
  id: number;
}): Promise<MetadataRoute.Sitemap> {
  const start = id * 25000;
  const end = start + 25000;

  const entries: MetadataRoute.Sitemap = [];
  const date = new Date().toISOString();

  for (let i = start; i < end; i++) {
    entries.push({
      url: `https://stepup-online.net/blog/${i}`,
      lastModified: date,
    });
    entries.push({
      url: `https://stepup-online.net/tutorial/${i}`,
      lastModified: date,
    });
  }

  return entries;
}
