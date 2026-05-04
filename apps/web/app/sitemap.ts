import type { MetadataRoute } from 'next'

export function generateSitemaps() {
  // To handle 200,000+ pages (100k blogs, 100k tutorials), we need multiple sitemaps
  // since Google limits each sitemap to 50,000 URLs.
  // 4 sitemaps * 50,000 = 200,000 pages max
  return [{ id: 0 }, { id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]
}

export default function sitemap({ id }: { id: number }): MetadataRoute.Sitemap {
  const start = id * 50000;
  const urls: MetadataRoute.Sitemap = [];

  // Mix of blogs and tutorials
  for (let i = 0; i < 25000; i++) {
    urls.push({
      url: `https://stepup-online.net/blog/blog-post-${start + i}`,
      lastModified: new Date()
    });
    urls.push({
      url: `https://stepup-online.net/tutorial/tutorial-post-${start + i}`,
      lastModified: new Date()
    });
  }

  return urls;
}
