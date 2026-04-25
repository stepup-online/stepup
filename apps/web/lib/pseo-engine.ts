export const industries = [
  'retail', 'healthcare', 'finance', 'real-estate', 'education',
  'construction', 'software', 'manufacturing', 'hospitality', 'agency',
  'non-profit', 'legal', 'logistics', 'automotive', 'ecommerce',
  'travel', 'media', 'telecom', 'energy', 'agriculture', 'pharmaceuticals'
];

export const roles = [
  'founder', 'ceo', 'cfo', 'cto', 'manager', 'director', 'freelancer',
  'consultant', 'developer', 'designer', 'marketer', 'sales-rep',
  'hr-admin', 'support-agent', 'accountant', 'lawyer', 'contractor',
  'teacher', 'doctor', 'nurse', 'writer', 'creator', 'influencer'
];

export const competitors = [
  'salesforce', 'hubspot', 'zoho', 'jira', 'asana', 'monday', 'clickup',
  'notion', 'zendesk', 'freshdesk', 'intercom', 'stripe', 'quickbooks',
  'xero', 'sap', 'oracle', 'microsoft-dynamics', 'pipedrive', 'airtable',
  'smartsheet', 'wrike', 'basecamp', 'trello', 'slack', 'teams'
];

export const features = [
  'crm', 'invoicing', 'helpdesk', 'live-chat', 'knowledge-base',
  'surveys', 'tables', 'analytics', 'campaigns', 'landing-pages',
  'booking', 'documents', 'billing', 'inventory', 'payroll',
  'time-tracking', 'expense-management', 'applicant-tracking', 'learning-management'
];

export const workflows = [
  'onboarding', 'ticketing', 'billing', 'reporting', 'scheduling',
  'collaboration', 'lead-generation', 'customer-support', 'project-tracking',
  'time-tracking', 'performance-reviews', 'contract-management', 'expense-approvals'
];

export function capitalize(str: string): string {
  if (!str) return '';
  return str.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

export function parseSlug(slug: string) {
  // Try to parse different patterns

  // pattern: best-[feature]-software-for-[role]
  let match = slug.match(/^best-(.+)-software-for-(.+)$/);
  if (match) return { type: 'best-feature-role', feature: match[1], role: match[2] };

  // pattern: how-to-use-[feature]-for-[industry]
  match = slug.match(/^how-to-use-(.+)-for-(.+)$/);
  if (match) return { type: 'how-to-feature-industry', feature: match[1], industry: match[2] };

  // pattern: stepup-vs-[competitor]-for-[industry]
  match = slug.match(/^stepup-vs-(.+)-for-(.+)$/);
  if (match) return { type: 'vs-competitor-industry', competitor: match[1], industry: match[2] };

  // pattern: stepup-for-[industry]
  match = slug.match(/^stepup-for-(.+)$/);
  if (match && industries.includes(match[1])) return { type: 'for-industry', industry: match[1] };

  // pattern: stepup-for-[role]
  match = slug.match(/^stepup-for-(.+)$/);
  if (match && roles.includes(match[1])) return { type: 'for-role', role: match[1] };

  // pattern: setting-up-[workflow]-in-stepup
  match = slug.match(/^setting-up-(.+)-in-stepup$/);
  if (match) return { type: 'setup-workflow', workflow: match[1] };

  return { type: 'unknown', slug };
}

export function generateSitemapUrls(type: 'blog' | 'tutorials' | 'solutions') {
  const urls: string[] = [];

  if (type === 'blog') {
    for (const feature of features) {
      for (const role of roles) {
        urls.push(`/blog/best-${feature}-software-for-${role}`);
      }
      for (const industry of industries) {
        urls.push(`/blog/how-to-use-${feature}-for-${industry}`);
      }
    }
  } else if (type === 'tutorials') {
    for (const workflow of workflows) {
      urls.push(`/tutorials/setting-up-${workflow}-in-stepup`);
    }
    // Mix workflows and industries
    for (const workflow of workflows) {
      for (const industry of industries) {
        urls.push(`/tutorials/automating-${workflow}-in-${industry}`);
      }
    }
  } else if (type === 'solutions') {
    for (const industry of industries) {
      urls.push(`/solutions/stepup-for-${industry}`);
      for (const competitor of competitors) {
        urls.push(`/solutions/stepup-vs-${competitor}-for-${industry}`);
      }
    }
    for (const role of roles) {
      urls.push(`/solutions/stepup-for-${role}`);
    }
  }

  return urls;
}
