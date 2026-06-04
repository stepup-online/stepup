import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = "https://stepup-online.net";

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/workspace/admin-console/", "/checkout/invoice/", "/reports/shared/"]
    },
    sitemap: `${baseUrl}/sitemap.xml`
  };
}
