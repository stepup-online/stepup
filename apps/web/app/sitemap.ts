import { MetadataRoute } from 'next';
import { generateSlugs } from '../lib/pseo-engine';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://stepup-online.net';

  // Base routes
  const routes = [
    '',
    '/about',
    '/pricing',
    '/contact',
    '/blog',
    '/docs',
    '/features'
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: route === '' ? 1 : 0.8,
  }));

  // Generate SEO dynamic routes (subset for main sitemap to not exceed limits)
  // In a real production app with 100k+ pages, we would use Next.js sitemap index
  // and multiple sitemap files.

  const blogSlugs = generateSlugs('blog').slice(0, 500);
  const tutorialSlugs = generateSlugs('tutorials').slice(0, 500);
  const solutionSlugs = generateSlugs('solutions').slice(0, 500);

  const blogRoutes = blogSlugs.map((slug) => ({
    url: `${baseUrl}/blog/${slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));

  const tutorialRoutes = tutorialSlugs.map((slug) => ({
    url: `${baseUrl}/tutorials/${slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));

  const solutionRoutes = solutionSlugs.map((slug) => ({
    url: `${baseUrl}/solutions/${slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.9, // Higher priority for bottom-of-funnel solution pages
  }));

  return [...routes, ...blogRoutes, ...tutorialRoutes, ...solutionRoutes];
}
