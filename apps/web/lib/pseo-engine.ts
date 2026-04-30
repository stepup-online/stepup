export const industries = [
  'technology', 'healthcare', 'finance', 'retail', 'education', 'manufacturing',
  'real-estate', 'construction', 'hospitality', 'transportation', 'logistics',
  'entertainment', 'media', 'sports', 'energy', 'telecommunications', 'agriculture',
  'automotive', 'pharmaceuticals', 'aerospace', 'defense', 'government', 'non-profit',
  'e-commerce', 'food-beverage', 'insurance', 'legal', 'mining', 'apparel', 'chemicals'
];

export const roles = [
  'developer', 'manager', 'designer', 'marketer', 'sales', 'hr', 'executive',
  'consultant', 'analyst', 'engineer', 'architect', 'director', 'vp', 'cto',
  'ceo', 'coo', 'cfo', 'cmo', 'freelancer', 'contractor', 'student', 'teacher',
  'administrator', 'coordinator', 'specialist', 'technician', 'supervisor', 'officer'
];

export const competitors = [
  'competitor-a', 'competitor-b', 'competitor-c', 'competitor-d', 'competitor-e',
  'legacy-system-x', 'old-tool-y', 'expensive-software-z', 'manual-process', 'spreadsheets'
];

export const topics = [
  'automation', 'productivity', 'management', 'collaboration', 'security',
  'analytics', 'integration', 'deployment', 'scaling', 'performance',
  'optimization', 'monitoring', 'reporting', 'tracking', 'planning',
  'forecasting', 'budgeting', 'scheduling', 'communication', 'training'
];

export const features = [
  'dashboard', 'reports', 'api', 'webhooks', 'sso', 'rbac', 'audit-logs',
  'mobile-app', 'offline-mode', 'real-time', 'notifications', 'custom-fields',
  'workflows', 'templates', 'integrations', 'export', 'import', 'billing'
];

export const adjectives = [
  'ultimate', 'complete', 'comprehensive', 'essential', 'advanced', 'simple',
  'easy', 'quick', 'fast', 'best', 'top', 'proven', 'effective', 'efficient',
  'modern', 'innovative', 'reliable', 'secure', 'scalable', 'flexible'
];

// Generates permutations
export function generateBlogSlugs(limit: number = 100000, offset: number = 0): string[] {
  const slugs: string[] = [];
  let count = 0;
  for (const topic of topics) {
    for (const industry of industries) {
      for (const adj of adjectives) {
        if (count >= offset && count < offset + limit) {
          slugs.push(`the-${adj}-guide-to-${topic}-in-${industry}`);
        }
        count++;
      }
    }
  }
  return slugs;
}

export function generateTutorialSlugs(limit: number = 100000, offset: number = 0): string[] {
  const slugs: string[] = [];
  let count = 0;
  for (const role of roles) {
    for (const feature of features) {
      for (const adj of adjectives) {
        if (count >= offset && count < offset + limit) {
          slugs.push(`${adj}-tutorial-${feature}-for-${role}s`);
        }
        count++;
      }
    }
  }
  return slugs;
}

export function generateSolutionSlugs(limit: number = 100000, offset: number = 0): string[] {
  const slugs: string[] = [];
  let count = 0;
  // StepUp vs Competitor for Industry
  for (const competitor of competitors) {
    for (const industry of industries) {
      if (count >= offset && count < offset + limit) {
        slugs.push(`stepup-vs-${competitor}-for-${industry}`);
      }
      count++;
    }
  }
  // StepUp for Role
  for (const role of roles) {
    for (const feature of features) {
      if (count >= offset && count < offset + limit) {
        slugs.push(`stepup-${feature}-for-${role}s`);
      }
      count++;
    }
  }
  return slugs;
}

export const getTotalBlogs = () => topics.length * industries.length * adjectives.length; // 20 * 30 * 20 = 12000
export const getTotalTutorials = () => roles.length * features.length * adjectives.length; // 28 * 18 * 20 = 10080
export const getTotalSolutions = () => (competitors.length * industries.length) + (roles.length * features.length); // 10 * 30 + 28 * 18 = 300 + 504 = 804
