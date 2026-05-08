import { MetadataRoute } from "next";

export async function generateSitemaps() {
  const numSitemaps = Math.ceil(100000 / 25000);
  return Array.from({ length: numSitemaps }).map((_, i) => ({ id: i }));
}

export default function sitemap({ id }: { id: number }): MetadataRoute.Sitemap {
  const start = id * 25000 + 1;
  const end = Math.min((id + 1) * 25000, 100000);

  const entries: MetadataRoute.Sitemap = [];

  for (let i = start; i <= end; i++) {
    entries.push({
      url: `https://stepup.com/blog/blog-${i}`,
      lastModified: new Date(),
    });
    entries.push({
      url: `https://stepup.com/tutorials/tutorial-${i}`,
      lastModified: new Date(),
    });
  }

  return entries;
}
