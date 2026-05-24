import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/workspace/",
        "/checkout/",
        "/checkout/invoice/",
        "/admin/",
        "/writer/",
        "/reports/shared/",
        "/support/ticket/",
      ],
    },
    sitemap: "https://stepup-online.net/sitemap.xml",
  };
}
