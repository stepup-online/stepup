import { getTotalBlogs, getTotalTutorials, getTotalSolutions } from '../../lib/pseo-engine';
import { NextResponse } from 'next/server';

const ITEMS_PER_SITEMAP = 40000;

export async function GET() {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.stepup.com';

  const totalItems = getTotalBlogs() + getTotalTutorials() + getTotalSolutions();
  const numSitemaps = Math.ceil(totalItems / ITEMS_PER_SITEMAP);

  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

  // Add static sitemaps if they exist (e.g., standard pages)
  xml += `  <sitemap>\n    <loc>${baseUrl}/sitemap-static.xml</loc>\n  </sitemap>\n`;

  // Add dynamic chunked sitemaps
  for (let i = 0; i < numSitemaps; i++) {
    xml += `  <sitemap>\n    <loc>${baseUrl}/sitemaps/${i}</loc>\n  </sitemap>\n`;
  }

  xml += '</sitemapindex>';

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate'
    }
  });
}
