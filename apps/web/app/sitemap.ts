import { MetadataRoute } from 'next';

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://stepup.com';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: BASE_URL,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
    // We are linking out to our programmatic sitemaps by standard Next.js behavior,
    // though typically next 15 generates a sitemap index for multiple route sitemaps automatically.
    // The specific app/sitemaps/[section]/sitemap.ts files handle their own routes.
  ];
}
