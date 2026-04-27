import { NextResponse } from 'next/server';
import { getAllRoutes } from '@/lib/pseo-engine';

const BATCH_SIZE = 40000;

export async function GET() {
  const allRoutes = getAllRoutes();
  const pages = Math.ceil(allRoutes.length / BATCH_SIZE);
  const baseUrl = 'https://stepup.com';

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap>
    <loc>${baseUrl}/sitemap-core.xml</loc>
    <lastmod>${new Date().toISOString()}</lastmod>
  </sitemap>
${Array.from({ length: pages }).map((_, i) => `  <sitemap>
    <loc>${baseUrl}/sitemaps/${i}</loc>
    <lastmod>${new Date().toISOString()}</lastmod>
  </sitemap>`).join('\n')}
</sitemapindex>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate'
    }
  });
}
