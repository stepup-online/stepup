import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin/",
        "/advertiser/",
        "/login",
        "/signup",
        "/checkout/",
        "/survey/",
        "/tables/form/",
      ],
    },
    sitemap: "https://stepup-online.net/sitemap.xml",
  };
}
