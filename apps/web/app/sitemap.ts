import { MetadataRoute } from "next";

export function generateSitemaps() {
  return [{ id: 0 }, { id: 1 }, { id: 2 }, { id: 3 }];
}

export default function sitemap({ id }: { id: number }): MetadataRoute.Sitemap {
  const isBlog = id < 2;
  const chunkIndex = isBlog ? id : id - 2;
  const start = chunkIndex * 50000;
  const end = Math.min(start + 50000, 100000);

  const urls: MetadataRoute.Sitemap = [];
  const type = isBlog ? "blogs" : "tutorials";
  const prefix = isBlog ? "blog" : "tutorial";

  for (let i = start; i < end; i++) {
    urls.push({
      url: `https://stepup-online.net/${type}/${prefix}-${i}`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  if (id === 0) {
    urls.unshift(
      {
        url: "https://stepup-online.net/",
        lastModified: new Date(),
        changeFrequency: "daily",
        priority: 1.0,
      },
      {
        url: "https://stepup-online.net/about",
        lastModified: new Date(),
        changeFrequency: "monthly",
        priority: 0.8,
      },
      {
        url: "https://stepup-online.net/contact",
        lastModified: new Date(),
        changeFrequency: "monthly",
        priority: 0.8,
      },
      {
        url: "https://stepup-online.net/pricing",
        lastModified: new Date(),
        changeFrequency: "weekly",
        priority: 0.9,
      },
    );
  }

  return urls;
}
