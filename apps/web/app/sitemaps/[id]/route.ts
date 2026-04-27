import { NextResponse } from 'next/server';
import { getAllRoutes } from '@/lib/pseo-engine';

const BATCH_SIZE = 40000;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const page = parseInt(id, 10);
  if (isNaN(page) || page < 0) {
    return new NextResponse('Invalid sitemap ID', { status: 400 });
  }

  const allRoutes = getAllRoutes();
  const start = page * BATCH_SIZE;
  const end = Math.min(start + BATCH_SIZE, allRoutes.length);

  if (start >= allRoutes.length) {
    return new NextResponse('Sitemap not found', { status: 404 });
  }

  const routes = allRoutes.slice(start, end);
  const baseUrl = 'https://stepup.com';

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes.map(route => `  <url>
    <loc>${baseUrl}${route}</loc>
    <lastmod>${new Date().toISOString()}</lastmod>
  </url>`).join('\n')}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate'
    }
  });
}
