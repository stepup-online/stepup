import { MetadataRoute } from 'next';
import {
  getTotalBlogPages, getBlogSlug,
  getTotalTutorialPages, getTutorialSlug,
  getTotalSolutionPages, getSolutionSlug
} from '../lib/pseo-engine';

const BATCH_SIZE = 40000;
const BASE_URL = 'https://stepup-online.net';

export async function generateSitemaps() {
  const sitemaps = [];

  const totalBlogs = getTotalBlogPages();
  const blogChunks = Math.ceil(totalBlogs / BATCH_SIZE);
  for (let i = 0; i < blogChunks; i++) {
    sitemaps.push({ id: `blog-${i}` });
  }

  const totalTutorials = getTotalTutorialPages();
  const tutorialChunks = Math.ceil(totalTutorials / BATCH_SIZE);
  for (let i = 0; i < tutorialChunks; i++) {
    sitemaps.push({ id: `tutorial-${i}` });
  }

  const totalSolutions = getTotalSolutionPages();
  const solutionChunks = Math.ceil(totalSolutions / BATCH_SIZE);
  for (let i = 0; i < solutionChunks; i++) {
    sitemaps.push({ id: `solution-${i}` });
  }

  return sitemaps;
}

export default async function sitemap({ id }: { id: string }): Promise<MetadataRoute.Sitemap> {
  const parts = id.split('-');
  const type = parts[0];
  const chunkIndex = parseInt(parts[1] || '0', 10);

  const start = chunkIndex * BATCH_SIZE;
  const entries: MetadataRoute.Sitemap = [];

  if (type === 'blog') {
    const total = getTotalBlogPages();
    const end = Math.min(start + BATCH_SIZE, total);
    for (let i = start; i < end; i++) {
      entries.push({
        url: `${BASE_URL}/blog/${getBlogSlug(i)}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  } else if (type === 'tutorial') {
    const total = getTotalTutorialPages();
    const end = Math.min(start + BATCH_SIZE, total);
    for (let i = start; i < end; i++) {
      entries.push({
        url: `${BASE_URL}/tutorials/${getTutorialSlug(i)}`,
        lastModified: new Date(),
        changeFrequency: 'weekly',
        priority: 0.7,
      });
    }
  } else if (type === 'solution') {
    const total = getTotalSolutionPages();
    const end = Math.min(start + BATCH_SIZE, total);
    for (let i = start; i < end; i++) {
      entries.push({
        url: `${BASE_URL}/solutions/${getSolutionSlug(i)}`,
        lastModified: new Date(),
        changeFrequency: 'monthly',
        priority: 0.9,
      });
    }
  }

  return entries;
}
