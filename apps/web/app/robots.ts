import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/checkout/",
        "/checkout/invoice/",
        "/support/ticket/",
        "/support/field-service/",
        "/support/feedback/",
        "/tables/form/",
        "/writer/",
        "/reports/shared/"
      ]
    },
    sitemap: "https://stepup-online.net/sitemap.xml"
  };
}
