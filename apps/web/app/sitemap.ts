import { MetadataRoute } from "next";
import {
  getTutorialSlugs,
  getAlternativeSlugs,
  getIntegrationSlugs,
  getIndustrySlugs
} from "../lib/pseo-engine";

const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://stepup-online.net";

export default function sitemap(): MetadataRoute.Sitemap {
  const tutorialSlugs = getTutorialSlugs();
  const alternativeSlugs = getAlternativeSlugs();
  const integrationSlugs = getIntegrationSlugs();
  const industrySlugs = getIndustrySlugs();

  const routes = [
    "",
    "/pricing",
    "/about",
    "/contact",
    "/blog/how-to-create-gst-invoice",
    "/blog/gst-invoice-format-india",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: route === "" ? 1 : 0.8,
  }));

  const dynamicRoutes = [
    ...tutorialSlugs.map((slug) => `/tutorials/${slug}`),
    ...alternativeSlugs.map((slug) => `/alternatives/${slug}`),
    ...integrationSlugs.map((slug) => `/integrations/${slug}`),
    ...industrySlugs.map((slug) => `/industries/${slug}`),
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  return [...routes, ...dynamicRoutes];
}
