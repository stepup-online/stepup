export const industries = [
  "technology", "healthcare", "finance", "education", "retail",
  "manufacturing", "real-estate", "construction", "hospitality", "logistics"
];

export const roles = [
  "ceo", "cto", "cfo", "manager", "developer", "designer", "marketer", "sales", "hr", "support"
];

export const competitors = [
  "salesforce", "hubspot", "zoho", "freshworks", "zendesk", "jira", "asana", "monday", "clickup", "notion"
];

export const features = [
  "crm", "erp", "hcm", "helpdesk", "project-management", "marketing-automation", "analytics", "billing", "inventory", "pos"
];

// Generate 40,000 slugs per section to easily hit 120,000 total URLs

export function getSitemapIdsForSection() {
  return [{ id: 0 }, { id: 1 }, { id: 2 }];
}

export function getUrlsForSitemapId(id: number, prefix: string) {
  const urls: string[] = [];
  const start = id * 40000;
  const end = start + 40000;
  for (let i = start; i < end; i++) {
    urls.push(`/${prefix}/${prefix}-post-${i}`);
  }
  return urls;
}

export function getPseoData(slug: string, section: string) {
  // Extract info from slug if we want to mock content
  const title = slug.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  return {
    title: `${title} - StepUp ${section.charAt(0).toUpperCase() + section.slice(1)}`,
    description: `Read the ultimate guide on ${title}. StepUp provides the best ${section} and resources.`,
    content: `Welcome to the comprehensive guide on ${title}. Here we discuss everything you need to know about this topic. This is a procedurally generated ${section} post optimized for SEO.`
  };
}
