import { MetadataRoute } from 'next';
import { industries, roles, competitors } from '../lib/pseo-engine';
import { appCategories } from '@stepup/app-registry';

const SITE_URL = 'https://stepup.com';

// Generate sitemaps dynamically and paginate them if necessary
export default function sitemap(): MetadataRoute.Sitemap {
  const sitemapUrls: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${SITE_URL}/about`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/pricing`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    // Add other static routes...
  ];

  // Generate dynamic tutorial routes based on our pSEO engine
  industries.forEach((industry) => {
    roles.forEach((role) => {
      sitemapUrls.push({
        url: `${SITE_URL}/tutorials/how-to-manage-${industry}-as-${role}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.7,
      });
    });
  });

  competitors.forEach((competitor) => {
    sitemapUrls.push({
      url: `${SITE_URL}/tutorials/stepup-vs-${competitor}`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    });
  });

  // Generate routes based on app categories
  appCategories.forEach((category) => {
    sitemapUrls.push({
      url: `${SITE_URL}/solutions/${category.id}`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    });
  });

  // Add blog posts
  industries.forEach((industry) => {
    sitemapUrls.push({
      url: `${SITE_URL}/blog/future-of-${industry}-management`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.7,
    });
  });

  roles.forEach((role) => {
    sitemapUrls.push({
      url: `${SITE_URL}/blog/essential-tools-for-every-${role}`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.7,
    });
  });

  return sitemapUrls;
}
