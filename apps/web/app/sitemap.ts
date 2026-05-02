import type { MetadataRoute } from "next";

const TOTAL_TUTORIALS = 100000;
const URLS_PER_SITEMAP = 50000;
const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://stepup.com";

export async function generateSitemaps() {
  const numberOfSitemaps = Math.ceil(TOTAL_TUTORIALS / URLS_PER_SITEMAP);
  return Array.from({ length: numberOfSitemaps }, (_, i) => ({
    id: i
  }));
}

export default async function sitemap({ id }: { id: number }): Promise<MetadataRoute.Sitemap> {
  const start = id * URLS_PER_SITEMAP + 1;
  const end = Math.min((id + 1) * URLS_PER_SITEMAP, TOTAL_TUTORIALS);

  const urls: MetadataRoute.Sitemap = [];

  // Always include base pages in the first chunk (id: 0)
  if (id === 0) {
    urls.push(
      {
        url: BASE_URL,
        lastModified: new Date().toISOString()
      },
      {
        url: `${BASE_URL}/hsn-codes`,
        lastModified: new Date().toISOString()
      },
      {
        url: `${BASE_URL}/blog/how-to-create-gst-invoice`,
        lastModified: new Date().toISOString()
      },
      {
        url: `${BASE_URL}/blog/gst-invoice-format-india`,
        lastModified: new Date().toISOString()
      }
    );
  }

  // Add paginated tutorials to this chunk
  for (let i = start; i <= end; i++) {
    urls.push({
      url: `${BASE_URL}/tutorials/tutorial-${i}`,
      lastModified: new Date().toISOString(),
      changeFrequency: "monthly",
      priority: 0.8
    });
  }

  return urls;
}
