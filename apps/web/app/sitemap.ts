import { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://stepup-online.net';

  const routes = [
    '',
    '/about',
    '/blog',
    '/blog/gst-invoice-format-india',
    '/blog/how-to-create-gst-invoice',
    '/careers',
    '/contact',
    '/docs',
    '/gst-invoice',
    '/help',
    '/hsn-codes',
    '/pricing',
    '/privacy',
    '/security',
    '/terms',
    '/tutorials',
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: 'daily',
    priority: route === '' ? 1 : 0.8,
  }));
}
