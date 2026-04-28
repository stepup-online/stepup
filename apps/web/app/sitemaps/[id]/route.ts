import { NextResponse } from 'next/server';
import { getSitemapUrls, getTotalSitemaps } from '../../../lib/pseo-engine';

export async function GET(request: Request, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const sitemapId = parseInt(id, 10);

  if (isNaN(sitemapId) || sitemapId < 0 || sitemapId >= getTotalSitemaps()) {
    return new NextResponse('Not found', { status: 404 });
  }

  const urls = getSitemapUrls(sitemapId);
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://stepup.com';

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(url => `  <url>
    <loc>${baseUrl}${url}</loc>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>`).join('\n')}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate'
    }
  });
}
