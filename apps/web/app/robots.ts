import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin/', '/api/', '/workspace/'],
    },
    sitemap: 'https://stepup-online.net/sitemap.xml',
  };
}
