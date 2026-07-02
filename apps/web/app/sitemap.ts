import type { MetadataRoute } from "next";

const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const sitemapData: MetadataRoute.Sitemap = [
    {
      url: "https://stepup-online.net/",
      changeFrequency: "daily",
      priority: 1.0
    }
  ];

  try {
    const response = await fetch(`${apiBase}/api/v1/knowledge-base/public/articles`);
    if (response.ok) {
      const articles = await response.json();
      articles.forEach((article: any) => {
        if (article.slug) {
          sitemapData.push({
            url: `https://stepup-online.net/blog/${article.slug}`,
            changeFrequency: "weekly",
            priority: 0.8
          });
        }
      });
    }
  } catch (error) {
    console.error("Error fetching articles for sitemap:", error);
  }

  return sitemapData;
}
