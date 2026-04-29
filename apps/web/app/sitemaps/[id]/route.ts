import { generateSlugs, TOTAL_SLUGS } from "../../../lib/pseo-engine";

const SITEMAP_LIMIT = 40000;

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sitemapIndex = parseInt(id.replace(".xml", ""), 10);

  if (isNaN(sitemapIndex) || sitemapIndex < 0) {
    return new Response("Invalid sitemap index", { status: 400 });
  }

  const offset = sitemapIndex * SITEMAP_LIMIT;

  if (offset >= TOTAL_SLUGS) {
    return new Response("Not found", { status: 404 });
  }

  const slugs = generateSlugs(SITEMAP_LIMIT, offset);

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://stepup.com";

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${slugs.map(slug => `
  <url>
    <loc>${baseUrl}/blog/${slug}</loc>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>
  `).join("")}
</urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml"
    }
  });
}
