import { NextResponse } from 'next/server';
import { getTotalSitemaps } from '../../lib/pseo-engine';

export async function GET() {
  const total = getTotalSitemaps();
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://stepup.com';

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Array.from({ length: total }).map((_, i) => `  <sitemap>
    <loc>${baseUrl}/sitemaps/${i}</loc>
  </sitemap>`).join('\n')}
</sitemapindex>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate'
    }
  });
}
