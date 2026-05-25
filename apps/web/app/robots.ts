import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = "https://stepup-online.net";

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin/", "/*?preview=", "/*?draft="],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
