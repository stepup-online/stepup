import { MetadataRoute } from "next";
import { industries, roles, competitors, features, concepts } from "../lib/pseo-engine";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://stepup.com";

// Massive combination generation for programmatic SEO
export const generateSitemaps = async () => {
  return [
    { id: 'static' },
    { id: 'blog-1' },
    { id: 'blog-2' },
    { id: 'tutorials-1' },
    { id: 'tutorials-2' },
    { id: 'solutions-1' },
    { id: 'solutions-2' },
  ]
}

export default async function sitemap({
  id,
}: {
  id: string
}): Promise<MetadataRoute.Sitemap> {
  const routes: MetadataRoute.Sitemap = [];

  if (id === 'static') {
     routes.push({ url: BASE_URL, lastModified: new Date() });
     routes.push({ url: `${BASE_URL}/pricing`, lastModified: new Date() });
     routes.push({ url: `${BASE_URL}/about`, lastModified: new Date() });
     return routes;
  }

  if (id.startsWith('blog')) {
     const combos = industries.flatMap(i => features.map(f => `${f}-for-${i}`));
     const start = id === 'blog-1' ? 0 : 25000;
     const slice = combos.slice(start, start + 25000);
     slice.forEach(slug => {
       routes.push({
         url: `${BASE_URL}/blog/${slug}`,
         lastModified: new Date(),
         changeFrequency: 'weekly',
         priority: 0.8
       })
     });
  }

  if (id.startsWith('tutorials')) {
     const combos = concepts.flatMap(c => features.map(f => `${c}-on-${f}`));
     const start = id === 'tutorials-1' ? 0 : 25000;
     const slice = combos.slice(start, start + 25000);
     slice.forEach(slug => {
       routes.push({
         url: `${BASE_URL}/tutorials/${slug}`,
         lastModified: new Date(),
         changeFrequency: 'monthly',
         priority: 0.7
       })
     });
  }

  if (id.startsWith('solutions')) {
     const combos = competitors.flatMap(c => features.map(f => `${f}-alternative-to-${c}`));
     const start = id === 'solutions-1' ? 0 : 25000;
     const slice = combos.slice(start, start + 25000);
     slice.forEach(slug => {
       routes.push({
         url: `${BASE_URL}/solutions/${slug}`,
         lastModified: new Date(),
         changeFrequency: 'monthly',
         priority: 0.9
       })
     });
  }

  return routes;
}
