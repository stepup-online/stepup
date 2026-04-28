import { NextRequest, NextResponse } from 'next/server';
import { getBlogSlugs, getTutorialSlugs, getSolutionSlugs, TOTAL_BLOGS, TOTAL_TUTORIALS, TOTAL_SOLUTIONS } from '@/lib/pseo-engine';

const URLS_PER_SITEMAP = 45000; // Safe limit below 50k

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sitemapId = parseInt(id, 10);

  if (isNaN(sitemapId) || sitemapId < 0) {
    return new NextResponse('Invalid sitemap ID', { status: 400 });
  }

  const offset = sitemapId * URLS_PER_SITEMAP;
  const baseUrl = 'https://stepup.com';

  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

  // Determine what type of sitemap this is based on ID ranges
  const maxBlogId = Math.ceil(TOTAL_BLOGS / URLS_PER_SITEMAP);
  const maxTutorialId = Math.ceil(TOTAL_TUTORIALS / URLS_PER_SITEMAP);
  const maxSolutionId = Math.ceil(TOTAL_SOLUTIONS / URLS_PER_SITEMAP);

  if (sitemapId < maxBlogId) {
    const slugs = getBlogSlugs(offset, URLS_PER_SITEMAP);
    for (const slug of slugs) {
      xml += `  <url>\n    <loc>${baseUrl}/blog/${slug}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>\n`;
    }
  } else if (sitemapId < maxBlogId + maxTutorialId) {
    const localOffset = (sitemapId - maxBlogId) * URLS_PER_SITEMAP;
    const slugs = getTutorialSlugs(localOffset, URLS_PER_SITEMAP);
    for (const slug of slugs) {
      xml += `  <url>\n    <loc>${baseUrl}/tutorials/${slug}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>\n`;
    }
  } else if (sitemapId < maxBlogId + maxTutorialId + maxSolutionId) {
    const localOffset = (sitemapId - maxBlogId - maxTutorialId) * URLS_PER_SITEMAP;
    const slugs = getSolutionSlugs(localOffset, URLS_PER_SITEMAP);
    for (const slug of slugs) {
      xml += `  <url>\n    <loc>${baseUrl}/solutions/${slug}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>\n`;
    }
  }

  xml += '</urlset>';

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400',
    },
  });
}
