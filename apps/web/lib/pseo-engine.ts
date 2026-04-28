export const industries = [
  'technology', 'healthcare', 'finance', 'education', 'retail', 'manufacturing',
  'logistics', 'real-estate', 'construction', 'hospitality', 'automotive',
  'agriculture', 'energy', 'entertainment', 'telecommunications', 'pharmaceuticals',
  'aerospace', 'defense', 'insurance', 'media', 'ecommerce', 'fitness',
  'gaming', 'legal', 'non-profit', 'public-sector', 'travel', 'utilities',
  'veterinary', 'wellness', 'architecture', 'consulting', 'design', 'events',
  'fashion', 'food-beverage', 'government', 'marketing', 'mining', 'transportation'
];

export const roles = [
  'ceo', 'cto', 'cfo', 'manager', 'developer', 'designer', 'marketer',
  'sales', 'hr', 'support', 'founder', 'director', 'vp', 'executive',
  'consultant', 'analyst', 'engineer', 'architect', 'specialist', 'coordinator',
  'administrator', 'freelancer', 'owner', 'partner', 'president', 'supervisor',
  'lead', 'head', 'officer', 'principal', 'strategist', 'technician', 'planner',
  'advisor', 'researcher', 'writer', 'editor', 'producer', 'controller', 'accountant'
];

export const competitors = [
  'competitor-a', 'competitor-b', 'competitor-c', 'legacy-tool', 'spreadsheet',
  'pen-and-paper', 'manual-process', 'old-software', 'outdated-system', 'traditional-method',
  'salesforce', 'hubspot', 'zoho', 'freshworks', 'zendesk', 'jira', 'monday',
  'asana', 'trello', 'notion', 'clickup', 'smartsheet', 'wrike', 'airtable',
  'basecamp', 'slack', 'teams', 'google-workspace', 'microsoft-365', 'dropbox',
  'box', 'docusign', 'sap', 'oracle', 'workday', 'servicenow', 'quickbooks',
  'xero', 'sage', 'netsuite'
];

export const features = [
  'billing', 'invoicing', 'inventory', 'crm', 'hr', 'project-management',
  'reporting', 'analytics', 'automation', 'integrations', 'scheduling',
  'communication', 'collaboration', 'document-management', 'time-tracking',
  'expense-management', 'payroll', 'compliance', 'security', 'api',
  'dashboard', 'notifications', 'permissions', 'search', 'export', 'import',
  'backup', 'customization', 'branding', 'mobile-app', 'web-app', 'desktop-app',
  'offline-mode', 'real-time', 'multi-user', 'audit-log', 'sso', 'mfa',
  'encryption', 'cloud-storage'
];

export function parseSlug(slug: string) {
  const foundFeature = features.find(f => slug.includes(f)) || 'software';
  const foundIndustry = industries.find(i => slug.includes(i)) || 'business';
  const foundRole = roles.find(r => slug.includes(r)) || 'professional';
  const foundCompetitor = competitors.find(c => slug.includes(c)) || 'other-tools';

  return {
    feature: foundFeature,
    industry: foundIndustry,
    role: foundRole,
    competitor: foundCompetitor,
  };
}

export function formatTitleCase(str: string) {
  return str.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

// Generators for sitemaps
export function getBlogSlugs(offset: number, limit: number) {
  const slugs: string[] = [];
  let count = 0;
  for (const feature of features) {
    for (const industry of industries) {
      for (const role of roles) {
        if (count >= offset && count < offset + limit) {
          slugs.push(`how-to-use-${feature}-for-${industry}-${role}`);
        }
        count++;
        if (count >= offset + limit) return slugs;
      }
    }
  }
  return slugs;
}

export function getTutorialSlugs(offset: number, limit: number) {
  const slugs: string[] = [];
  let count = 0;
  for (const feature of features) {
    for (const industry of industries) {
      for (const role of roles) {
        if (count >= offset && count < offset + limit) {
          slugs.push(`${feature}-tutorial-for-${industry}-${role}`);
        }
        count++;
        if (count >= offset + limit) return slugs;
      }
    }
  }
  return slugs;
}

export function getSolutionSlugs(offset: number, limit: number) {
  const slugs: string[] = [];
  let count = 0;
  for (const competitor of competitors) {
    for (const industry of industries) {
      for (const role of roles) {
        if (count >= offset && count < offset + limit) {
          slugs.push(`${competitor}-alternative-for-${industry}-${role}`);
        }
        count++;
        if (count >= offset + limit) return slugs;
      }
    }
  }
  return slugs;
}

export const TOTAL_BLOGS = features.length * industries.length * roles.length;
export const TOTAL_TUTORIALS = features.length * industries.length * roles.length;
export const TOTAL_SOLUTIONS = competitors.length * industries.length * roles.length;
