import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = "https://stepup-online.net";

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/workspace/admin-console", "/workspace/settings"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
