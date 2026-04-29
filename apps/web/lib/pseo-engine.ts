export const industries = [
  "retail", "manufacturing", "healthcare", "education", "real-estate", "technology", "finance", "logistics",
  "construction", "hospitality", "automotive", "agriculture", "energy", "entertainment", "telecommunications"
];

export const roles = [
  "ceo", "cfo", "cto", "manager", "director", "admin", "developer", "designer",
  "marketer", "sales", "hr", "support", "consultant", "analyst", "engineer"
];

export const competitors = [
  "zoho", "salesforce", "hubspot", "freshworks", "zendesk", "monday", "asana",
  "jira", "trello", "notion", "airtable", "clickup", "wrike", "smartsheet"
];

export const useCases = [
  "crm", "erp", "hris", "helpdesk", "project-management", "marketing-automation",
  "billing", "analytics", "inventory", "scheduling", "document-management"
];

export function generateAllSlugs(): string[] {
  const slugs: string[] = [];

  // Blogs: stepup-for-[industry]-[useCase]
  for (const industry of industries) {
    for (const useCase of useCases) {
      slugs.push(`/blog/stepup-for-${industry}-${useCase}`);
    }
  }

  // Tutorials: how-to-use-stepup-for-[role]-[useCase]
  for (const role of roles) {
    for (const useCase of useCases) {
      slugs.push(`/tutorials/how-to-use-stepup-for-${role}-${useCase}`);
    }
  }

  // Solutions: stepup-alternative-to-[competitor]-for-[industry]
  for (const competitor of competitors) {
    for (const industry of industries) {
      slugs.push(`/solutions/stepup-alternative-to-${competitor}-for-${industry}`);
    }
  }

  // Add more to hit a larger number if needed, but 100k+ is requested.
  // Let's generate a lot programmatically.
  for (let i = 1; i <= 100000; i++) {
     slugs.push(`/blog/scale-your-business-part-${i}`);
  }

  return slugs;
}

export function getSeoData(path: string) {
  // path could be like /blog/stepup-for-retail-crm
  const segments = path.split('/').filter(Boolean);
  const section = segments[0];
  const slug = segments[1] || '';

  const title = slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  return {
    title: `${title} | StepUp`,
    description: `Comprehensive guide and platform features for ${title.toLowerCase()}. Learn how StepUp can help you rank top on Google and optimize your workflow.`,
    content: `Welcome to the ultimate guide for ${title.toLowerCase()}. StepUp provides the best tools to manage your business effectively.`
  };
}
