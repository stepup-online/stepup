import { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://stepup-online.net';

  // Core static public pages
  const staticRoutes = [
    '',
    '/about',
    '/careers',
    '/contact',
    '/pricing',
    '/privacy',
    '/terms',
    '/security',
    '/login',
    '/signup',
    '/help',
    '/partners',
    '/press',
    '/workspace',
    '/live-chat',
    '/referrals',
    '/hsn-codes',
    '/gst-invoice',
  ];

  return staticRoutes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: 'weekly',
    priority: route === '' ? 1 : 0.8,
  }));
}
