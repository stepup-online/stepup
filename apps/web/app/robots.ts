import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/workspace/",
        "/api/",
        "/checkout/",
        "/admin/",
        "/advertiser/",
      ],
    },
    sitemap: "https://stepup-online.net/sitemap.xml",
  };
}
