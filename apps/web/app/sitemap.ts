import { MetadataRoute } from "next";
import { appRegistry } from "@stepup/app-registry";
import { industries, roles, competitors, useCases } from "../lib/pseo-engine";

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://stepup-online.net";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}`, lastModified: new Date(), changeFrequency: "daily", priority: 1 },
    { url: `${baseUrl}/gst-invoice`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/hsn-codes`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/live-chat`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/pricing`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.8 },
  ];

  // We only include a subset in the sitemap to avoid exceeding limits
  // Search engines will discover the rest through internal linking
  for (const app of appRegistry.slice(0, 5)) {
    for (const industry of industries.slice(0, 3)) {
      routes.push({
        url: `${baseUrl}/tutorials/how-to-use-${app.slug}-for-${industry}`,
        lastModified: new Date(),
        changeFrequency: "monthly",
        priority: 0.6
      });
    }

    for (const competitor of competitors.slice(0, 3)) {
      routes.push({
        url: `${baseUrl}/alternatives/${app.slug}-vs-${competitor}`,
        lastModified: new Date(),
        changeFrequency: "monthly",
        priority: 0.6
      });
    }
  }

  return routes;
}
