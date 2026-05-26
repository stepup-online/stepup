import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://stepup-online.net';

  const urls: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    { url: `${baseUrl}/pricing`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/about`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.5 },
  ];

  const categories = [
    'crm', 'erp', 'hr', 'finance', 'marketing', 'sales', 'analytics',
    'support', 'operations', 'project-management', 'ai', 'automation'
  ];

  const types = ['software', 'tools', 'platform', 'system', 'app', 'solution', 'management'];
  const targets = ['small-business', 'enterprise', 'startups', 'agencies', 'freelancers'];

  for (const category of categories) {
    for (const type of types) {
      for (const target of targets) {
        // Feature pages
        urls.push({
          url: `${baseUrl}/features/best-${category}-${type}-for-${target}`,
          lastModified: new Date(),
          changeFrequency: 'weekly',
          priority: 0.7,
        });

        // Blog pages
        urls.push({
          url: `${baseUrl}/blog/how-to-choose-${category}-${type}-for-${target}`,
          lastModified: new Date(),
          changeFrequency: 'monthly',
          priority: 0.6,
        });

        // Tutorials
        urls.push({
          url: `${baseUrl}/tutorials/implementing-${category}-${type}-in-${target}`,
          lastModified: new Date(),
          changeFrequency: 'monthly',
          priority: 0.6,
        });

        // Alternatives
        urls.push({
          url: `${baseUrl}/alternatives/top-${category}-alternatives-for-${target}`,
          lastModified: new Date(),
          changeFrequency: 'monthly',
          priority: 0.6,
        });
      }
    }
  }

  // Generate 420 * 4 = 1680 highly targeted SEO URLs.

  return urls;
}
