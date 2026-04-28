export const features = [
  'live-chat', 'field-service', 'workspace', 'analytics', 'automation',
  'desk', 'survey', 'campaigns', 'sms', 'social-media',
  'events', 'landing-page', 'page-sense', 'tables', 'invoicing',
  'billing', 'payroll', 'hr', 'inventory', 'purchase',
  'books', 'budget', 'calendar', 'checkout', 'directory',
  'knowledge-base', 'leave', 'mail', 'meet', 'mobile',
  'notebook', 'pulse', 'quality', 'recruit', 'reports',
  'sheet', 'show', 'sign', 'sites', 'skills',
  'space', 'spend', 'studio', 'timesheets', 'todo',
  'vault', 'voice', 'webinar', 'writer', 'projects'
];

export const industries = [
  'healthcare', 'finance', 'retail', 'construction', 'education',
  'software', 'manufacturing', 'real-estate', 'restaurant', 'salon',
  'hospitality', 'automotive', 'logistics', 'agriculture', 'energy',
  'telecom', 'media', 'entertainment', 'insurance', 'legal',
  'pharmaceuticals', 'biotech', 'aerospace', 'defense', 'government',
  'non-profit', 'ecommerce', 'travel', 'tourism', 'fitness',
  'wellness', 'beauty', 'fashion', 'apparel', 'food-beverage',
  'grocery', 'mining', 'forestry', 'marine', 'aviation',
  'transportation', 'warehousing', 'distribution', 'wholesale', 'b2b',
  'b2c', 'saas', 'fintech', 'edtech', 'healthtech'
];

export const roles = [
  'manager', 'executive', 'specialist', 'director', 'hr',
  'founder', 'ceo', 'cfo', 'cto', 'coo',
  'admin', 'supervisor', 'coordinator', 'analyst', 'consultant',
  'developer', 'designer', 'engineer', 'architect', 'planner'
];

export const tasks = [
  'scaling', 'improving', 'managing', 'automating', 'reporting',
  'optimizing', 'streamlining', 'tracking', 'evaluating', 'deploying',
  'monitoring', 'analyzing', 'planning', 'executing', 'designing',
  'building', 'testing', 'maintaining', 'upgrading', 'securing'
];

export function getAllPseoRoutes(): string[] {
  const routes: string[] = [];

  // Solutions
  for (const feature of features) {
    for (const industry of industries) {
      routes.push(`/solutions/${feature}-for-${industry}`);
    }
    for (const role of roles) {
      routes.push(`/solutions/${feature}-for-${role}`);
    }
  } // 50 * 50 = 2500 + 50 * 20 = 1000 = 3500

  // Blogs
  for (const feature of features) {
    for (const industry of industries) {
      routes.push(`/blog/how-to-implement-${feature}-in-${industry}`);
      for (const task of tasks) {
        routes.push(`/blog/${task}-${feature}-in-${industry}`);
      }
    }
  } // 50 * 50 = 2500 + 50 * 50 * 20 = 50,000

  // Tutorials
  for (const feature of features) {
    for (const role of roles) {
      routes.push(`/tutorials/step-by-step-${feature}-setup-for-${role}`);
      for (const task of tasks) {
        routes.push(`/tutorials/${task}-with-${feature}-as-a-${role}`);
      }
    }
  } // 50 * 20 = 1000 + 50 * 20 * 20 = 20,000

  // Let's add more to hit > 100,000
  // Competitors vs
  const competitors = ['zendesk', 'salesforce', 'hubspot', 'jira', 'monday', 'asana', 'clickup'];
  for (const feature of features) {
    for (const competitor of competitors) {
      routes.push(`/solutions/stepup-${feature}-vs-${competitor}`);
      for (const industry of industries) {
        routes.push(`/blog/why-choose-stepup-${feature}-over-${competitor}-for-${industry}`);
      }
    }
  } // 50 * 7 = 350 + 50 * 7 * 50 = 17,500

  // Extra blog combinations
  for (const industry of industries) {
    for (const role of roles) {
      for (const task of tasks) {
        routes.push(`/blog/${task}-operations-for-${role}-in-${industry}`);
      }
    }
  } // 50 * 20 * 20 = 20,000

  return routes;
}

export function getSitemapUrls(id: number): string[] {
  const allRoutes = getAllPseoRoutes();
  const perPage = 40000;
  const start = id * perPage;
  const end = start + perPage;
  return allRoutes.slice(start, end);
}

export function getTotalSitemaps(): number {
  const totalRoutes = getAllPseoRoutes().length;
  return Math.ceil(totalRoutes / 40000);
}

export function parseSlugToData(slug: string): { title: string, description: string, h1: string, content: string } {
  // Simple utility to capitalize and format the slug into readable text
  const cleanSlug = slug.replace(/-/g, ' ');
  const title = cleanSlug.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  return {
    title: `${title} | StepUp`,
    description: `Learn everything about ${cleanSlug} with StepUp's comprehensive platform. Improve your workflow and scale your operations today.`,
    h1: title,
    content: `Welcome to our comprehensive guide on ${cleanSlug}. StepUp provides the ultimate platform to help you succeed. In this article, we cover best practices, strategies, and step-by-step instructions. Start streamlining your operations and achieve your business goals faster with StepUp.`
  };
}
