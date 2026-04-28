import { NextResponse } from 'next/server';
import { TOTAL_BLOGS, TOTAL_TUTORIALS, TOTAL_SOLUTIONS } from '@/lib/pseo-engine';

const URLS_PER_SITEMAP = 45000;

export async function GET() {
  const baseUrl = 'https://stepup.com';

  const totalSitemaps = Math.ceil(TOTAL_BLOGS / URLS_PER_SITEMAP) +
                        Math.ceil(TOTAL_TUTORIALS / URLS_PER_SITEMAP) +
                        Math.ceil(TOTAL_SOLUTIONS / URLS_PER_SITEMAP);

  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

  for (let i = 0; i < totalSitemaps; i++) {
    xml += `  <sitemap>\n    <loc>${baseUrl}/sitemaps/${i}</loc>\n  </sitemap>\n`;
  }

  xml += '</sitemapindex>';

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400',
    },
  });
}
