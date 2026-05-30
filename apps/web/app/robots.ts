import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin/',
        '/advertiser/',
        '/analytics/',
        '/checkout/',
        '/workspace/',
        '/api/',
      ],
    },
    sitemap: 'https://stepup-online.net/sitemap.xml',
  };
}
