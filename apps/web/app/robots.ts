import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://stepup-online.net';

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin/',
        '/advertiser/',
        '/checkout/',
        '/documents/',
        '/reports/',
        '/support/',
        '/survey/',
        '/tables/',
        '/workspace/',
        '/writer/',
      ],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
