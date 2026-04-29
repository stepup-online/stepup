import type { MetadataRoute } from "next";
import {
  actions,
  competitors,
  features,
  getBlogSlug,
  getSolutionSlug,
  getTutorialSlug,
  industries,
  roles
} from "../lib/pseo-engine";

export async function generateSitemaps() {
  return [{ id: 0 }, { id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }];
}

export default async function sitemap({ id }: { id: number }): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://stepup.com";
  const sitemapUrls: MetadataRoute.Sitemap = [];
  const limit = 50000;

  const totalBlogs = industries.length * roles.length * actions.length;
  const totalTutorials = features.length * actions.length;
  const totalSolutions = competitors.length * industries.length;

  const startIndex = id * limit;
  let currentCount = 0;

  // Static routes
  if (id === 0) {
    const staticRoutes = [
      "",
      "/about",
      "/pricing",
      "/contact",
      "/blog",
      "/tutorials",
      "/solutions"
    ];

    for (const route of staticRoutes) {
      if (sitemapUrls.length >= limit) break;
      sitemapUrls.push({
        url: `${baseUrl}${route}`,
        lastModified: new Date(),
        changeFrequency: "daily",
        priority: route === "" ? 1 : 0.8
      });
    }
  }

  // Generate Blogs
  for (let i = 0; i < industries.length; i++) {
    for (let r = 0; r < roles.length; r++) {
      for (let a = 0; a < actions.length; a++) {
        if (currentCount >= startIndex && sitemapUrls.length < limit) {
          sitemapUrls.push({
            url: `${baseUrl}/blog/${getBlogSlug(i, r, a)}`,
            lastModified: new Date(),
            changeFrequency: "monthly",
            priority: 0.6
          });
        }
        currentCount++;
        if (sitemapUrls.length >= limit) break;
      }
      if (sitemapUrls.length >= limit) break;
    }
    if (sitemapUrls.length >= limit) break;
  }

  // Generate Tutorials
  if (sitemapUrls.length < limit) {
    for (let f = 0; f < features.length; f++) {
      for (let a = 0; a < actions.length; a++) {
        if (currentCount >= startIndex && sitemapUrls.length < limit) {
          sitemapUrls.push({
            url: `${baseUrl}/tutorials/${getTutorialSlug(f, a)}`,
            lastModified: new Date(),
            changeFrequency: "monthly",
            priority: 0.6
          });
        }
        currentCount++;
        if (sitemapUrls.length >= limit) break;
      }
      if (sitemapUrls.length >= limit) break;
    }
  }

  // Generate Solutions
  if (sitemapUrls.length < limit) {
    for (let c = 0; c < competitors.length; c++) {
      for (let i = 0; i < industries.length; i++) {
        if (currentCount >= startIndex && sitemapUrls.length < limit) {
          sitemapUrls.push({
            url: `${baseUrl}/solutions/${getSolutionSlug(c, i)}`,
            lastModified: new Date(),
            changeFrequency: "monthly",
            priority: 0.7
          });
        }
        currentCount++;
        if (sitemapUrls.length >= limit) break;
      }
      if (sitemapUrls.length >= limit) break;
    }
  }

  return sitemapUrls;
}
