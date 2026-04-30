import { generateBlogSlugs, generateTutorialSlugs, generateSolutionSlugs, getTotalBlogs, getTotalTutorials, getTotalSolutions } from '../../../lib/pseo-engine';
import { NextResponse } from 'next/server';

const ITEMS_PER_SITEMAP = 40000;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const sitemapId = parseInt(id, 10);

  if (isNaN(sitemapId) || sitemapId < 0) {
    return new NextResponse('Invalid sitemap ID', { status: 400 });
  }

  const offset = sitemapId * ITEMS_PER_SITEMAP;
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.stepup.com';

  const totalBlogs = getTotalBlogs();
  const totalTutorials = getTotalTutorials();
  const totalSolutions = getTotalSolutions();

  const totalItems = totalBlogs + totalTutorials + totalSolutions;

  if (offset >= totalItems) {
    return new NextResponse('Sitemap out of bounds', { status: 404 });
  }

  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

  let currentOffset = offset;
  let remainingLimit = ITEMS_PER_SITEMAP;

  // Process Blogs
  if (currentOffset < totalBlogs && remainingLimit > 0) {
    const fetchLimit = Math.min(remainingLimit, totalBlogs - currentOffset);
    const blogs = generateBlogSlugs(fetchLimit, currentOffset);
    for (const slug of blogs) {
      xml += `  <url>\n    <loc>${baseUrl}/blog/${slug}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>\n`;
    }
    remainingLimit -= blogs.length;
    currentOffset = 0; // Reset offset for next category since we crossed the boundary
  } else {
    currentOffset -= totalBlogs;
  }

  // Process Tutorials
  if (currentOffset < totalTutorials && remainingLimit > 0) {
    const fetchLimit = Math.min(remainingLimit, totalTutorials - currentOffset);
    const tutorials = generateTutorialSlugs(fetchLimit, currentOffset);
    for (const slug of tutorials) {
      xml += `  <url>\n    <loc>${baseUrl}/tutorials/${slug}</loc>\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>\n`;
    }
    remainingLimit -= tutorials.length;
    currentOffset = 0;
  } else if (remainingLimit > 0) {
    currentOffset -= totalTutorials;
  }

  // Process Solutions
  if (currentOffset < totalSolutions && remainingLimit > 0) {
    const fetchLimit = Math.min(remainingLimit, totalSolutions - currentOffset);
    const solutions = generateSolutionSlugs(fetchLimit, currentOffset);
    for (const slug of solutions) {
      xml += `  <url>\n    <loc>${baseUrl}/solutions/${slug}</loc>\n    <changefreq>monthly</changefreq>\n    <priority>0.9</priority>\n  </url>\n`;
    }
  }

  xml += '</urlset>';

  return new NextResponse(xml, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate'
    }
  });
}
