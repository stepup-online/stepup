import { MetadataRoute } from 'next';
import { appRegistry } from '@stepup/app-registry';
import { competitors, industries, roles } from '../lib/pseo-engine';

const baseUrl = 'https://stepup-online.net';

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    '',
    '/about',
    '/contact',
    '/pricing',
    '/features',
    '/blog',
    '/docs',
    '/security',
    '/terms',
    '/privacy',
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: route === '' ? 1 : 0.8,
  }));

  const appRoutes = appRegistry.map((app) => ({
    url: `${baseUrl}/apps/${app.slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.9,
  }));

  const competitorRoutes = competitors.map((comp) => ({
    url: `${baseUrl}/alternatives/${comp.slug}`,
    lastModified: new Date(),
    changeFrequency: 'monthly' as const,
    priority: 0.8,
  }));

  // Limit tutorial sitemaps here so we don't blow up the core sitemap XML beyond 50k URLs.
  // In a real prod setup, we would generate a sitemap index file and multiple paginated XMLs.
  // For the core sitemap, we'll index the top 10 apps x top 5 industries x top 5 roles.

  const tutorialRoutes: MetadataRoute.Sitemap = [];
  for (const app of appRegistry.slice(0, 10)) {
    for (const industry of industries.slice(0, 5)) {
      tutorialRoutes.push({
        url: `${baseUrl}/tutorials/${app.slug}/${industry.slug}`,
        lastModified: new Date(),
        changeFrequency: 'monthly' as const,
        priority: 0.6,
      });
      for (const role of roles.slice(0, 5)) {
        tutorialRoutes.push({
          url: `${baseUrl}/tutorials/${app.slug}/${industry.slug}/${role.slug}`,
          lastModified: new Date(),
          changeFrequency: 'monthly' as const,
          priority: 0.5,
        });
      }
    }
  }

  return [...routes, ...appRoutes, ...competitorRoutes, ...tutorialRoutes];
}
