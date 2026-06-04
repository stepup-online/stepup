import { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://stepup-online.net';

  const routes = [
    '',
    '/about',
    '/careers',
    '/contact',
    '/docs',
    '/gst-invoice',
    '/help',
    '/hsn-codes',
    '/live-chat',
    '/login',
    '/partners',
    '/press',
    '/pricing',
    '/privacy',
    '/referrals',
    '/security',
    '/signup',
    '/terms',
    '/workspace'
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: route === '' ? 1 : 0.8,
  }));

  const blogRoutes = [
    '/blog/gst-invoice-format-india',
    '/blog/how-to-create-gst-invoice',
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));


  const tutorialRoutes = [
    '/tutorials',
    '/tutorials/getting-started',
    '/tutorials/advanced-gst-invoicing',
    '/tutorials/team-collaboration',
    '/tutorials/inventory-management',
    '/tutorials/financial-reporting',
    '/tutorials/crm-basics',
    '/tutorials/workflow-automation',
    '/tutorials/api-integration',
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }));

  return [...routes, ...blogRoutes, ...tutorialRoutes];
}
