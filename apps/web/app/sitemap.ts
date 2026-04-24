import { MetadataRoute } from "next";
import { getAllRoutes } from "../lib/pseo-engine";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://stepup.com";

// In Next.js, to handle large sitemaps (over 50k), we should generate multiple sitemap files.
// Next.js App Router supports generateSitemaps for this purpose.

const MAX_URLS_PER_SITEMAP = 50000;

export async function generateSitemaps() {
  const routes = getAllRoutes();
  const numSitemaps = Math.ceil(routes.length / MAX_URLS_PER_SITEMAP);

  // Create an array of sitemap IDs: [{ id: 0 }, { id: 1 }, ...]
  return Array.from({ length: numSitemaps }, (_, i) => ({ id: i }));
}

export default async function sitemap({ id }: { id: number }): Promise<MetadataRoute.Sitemap> {
  const routes = getAllRoutes();

  // Calculate the slice for the current sitemap ID
  const start = id * MAX_URLS_PER_SITEMAP;
  const end = start + MAX_URLS_PER_SITEMAP;
  const slicedRoutes = routes.slice(start, end);

  return slicedRoutes.map((route) => ({
    url: `${BASE_URL}${route}`,
    lastModified: new Date(),
    changeFrequency: "weekly",
    priority: 0.7,
  }));
}
