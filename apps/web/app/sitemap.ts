import { MetadataRoute } from 'next';
import { generatePseoCombinations } from '../lib/pseo-engine';

export const revalidate = 86400; // Cache for 24 hours

export async function generateSitemaps() {
  const totalUrls = 100000;
  // Because we generate two routes (blog and tutorial) per combination,
  // limit combinations to 24000 to keep the final sitemap well under the 50,000 limit.
  const combinationsPerSitemap = 24000;
  const numSitemaps = Math.ceil((totalUrls / 2) / combinationsPerSitemap);

  return Array.from({ length: numSitemaps }, (_, i) => ({ id: i }));
}

export default async function sitemap({ id }: { id: number }): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://stepup-online.net';
  const combinationsPerSitemap = 24000;

  const combinations = generatePseoCombinations(combinationsPerSitemap, id * combinationsPerSitemap);

  const seoRoutes = combinations.map(slug => ({
    url: `${baseUrl}/blog/${slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }));

  const tutorialRoutes = combinations.map(slug => ({
    url: `${baseUrl}/tutorials/${slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }));

  const staticRoutes = [
    '',
    '/about',
    '/contact',
    '/pricing',
    '/blog',
    '/tutorials'
  ].map(route => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: route === '' ? 1.0 : 0.9,
  }));

  if (id === 0) {
    return [...staticRoutes, ...seoRoutes, ...tutorialRoutes];
  }

  return [...seoRoutes, ...tutorialRoutes];
}
