import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = "https://stepup-online.net";

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin/", "/workspace/", "/advertiser/"]
    },
    sitemap: `${baseUrl}/sitemap.xml`
  };
}
