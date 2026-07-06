import type { MetadataRoute } from "next";

const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";
const baseUrl = "https://stepup-online.net";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const routes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      changeFrequency: "daily",
      priority: 1.0
    },
    {
      url: `${baseUrl}/blog/how-to-create-gst-invoice`,
      changeFrequency: "weekly",
      priority: 0.8
    },
    {
      url: `${baseUrl}/blog/gst-invoice-format-india`,
      changeFrequency: "weekly",
      priority: 0.8
    }
  ];

  try {
    const response = await fetch(`${apiBase}/api/v1/knowledge-base/public/articles`, {
      cache: "no-store"
    });

    if (response.ok) {
      const data = await response.json();
      if (data && Array.isArray(data.items)) {
        for (const item of data.items) {
          routes.push({
            url: `${baseUrl}/help/${item.slug}`,
            changeFrequency: "weekly",
            priority: 0.7
          });
        }
      }
    }
  } catch (err) {
    // Continue with static routes if dynamic fetch fails
  }

  return routes;
}
