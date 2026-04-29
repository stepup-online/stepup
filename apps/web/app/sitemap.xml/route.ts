import { TOTAL_SLUGS } from "../../lib/pseo-engine";

const SITEMAP_LIMIT = 40000;

export async function GET() {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://stepup.com";

  const numSitemaps = Math.ceil(TOTAL_SLUGS / SITEMAP_LIMIT);

  const sitemaps = Array.from({ length: numSitemaps }, (_, i) => `${baseUrl}/sitemaps/${i}.xml`);

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${sitemaps.map(url => `
  <sitemap>
    <loc>${url}</loc>
  </sitemap>
  `).join("")}
</sitemapindex>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml"
    }
  });
}
