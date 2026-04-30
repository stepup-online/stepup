export const industries = ['retail', 'healthcare', 'finance', 'education', 'manufacturing', 'technology', 'logistics', 'real-estate', 'hospitality', 'agriculture', 'construction', 'media', 'entertainment', 'telecommunications', 'energy', 'utilities', 'transportation', 'automotive', 'aerospace', 'defense', 'pharmaceuticals', 'biotechnology', 'chemicals', 'mining', 'forestry', 'fishing', 'apparel', 'textiles', 'food-beverage', 'consumer-goods', 'electronics', 'furniture', 'hardware', 'software', 'internet', 'e-commerce', 'insurance', 'banking', 'investment', 'accounting', 'legal', 'consulting', 'advertising', 'public-relations', 'publishing', 'design', 'architecture', 'engineering', 'research', 'non-profit', 'government', 'military', 'police', 'fire', 'emergency', 'sports', 'fitness', 'wellness', 'beauty', 'personal-care'];
export const roles = ['admin', 'manager', 'developer', 'designer', 'marketer', 'sales', 'hr', 'support', 'executive', 'analyst', 'engineer', 'architect', 'consultant', 'director', 'vp', 'cxo', 'founder', 'owner', 'partner', 'investor', 'student', 'teacher', 'professor', 'researcher', 'scientist', 'writer', 'editor', 'producer', 'director-film', 'actor', 'musician', 'artist', 'photographer', 'videographer', 'animator', 'chef', 'cook', 'waiter', 'bartender', 'barista', 'driver', 'pilot', 'captain', 'sailor', 'mechanic', 'technician', 'electrician', 'plumber', 'carpenter', 'mason'];
export const features = ['invoicing', 'analytics', 'reporting', 'crm', 'erp', 'payroll', 'inventory', 'project-management', 'marketing', 'sales-automation', 'time-tracking', 'billing', 'accounting', 'tax', 'compliance', 'hris', 'ats', 'lms', 'cms', 'ecommerce', 'pos', 'helpdesk', 'ticketing', 'chat', 'email', 'calendar', 'scheduling', 'booking', 'reservations', 'events', 'document-management', 'file-sharing', 'collaboration', 'communication', 'video-conferencing', 'voip', 'pbx', 'call-center', 'crm-integration', 'erp-integration'];
export const competitors = ['sap', 'oracle', 'salesforce', 'microsoft', 'ibm', 'workday', 'servicenow', 'hubspot', 'zendesk', 'zoho', 'freshworks', 'intuit', 'xero', 'sage', 'netsuite'];

export interface PseoData {
  industry: string;
  role: string;
  feature: string;
  slug: string;
}

// Generate a slug based on index for the 100,000+ permutations
// combinations = industries.length * roles.length * features.length
export function getPseoDataFromIndex(index: number): PseoData | null {
  const numIndustries = industries.length;
  const numRoles = roles.length;
  const numFeatures = features.length;

  const total = numIndustries * numRoles * numFeatures;
  if (index < 0 || index >= total) return null;

  const featureIndex = index % numFeatures;
  const roleIndex = Math.floor(index / numFeatures) % numRoles;
  const industryIndex = Math.floor(index / (numFeatures * numRoles)) % numIndustries;

  const industry = industries[industryIndex];
  const role = roles[roleIndex];
  const feature = features[featureIndex];

  return {
    industry,
    role,
    feature,
    slug: `${feature}-for-${role}-in-${industry}`
  };
}

export function getTotalPseoPages(): number {
  return industries.length * roles.length * features.length;
}

export function getPseoDataFromSlug(slug: string): PseoData | null {
  const parts = slug.split('-for-');
  if (parts.length !== 2) return null;
  const feature = parts[0];
  const rest = parts[1].split('-in-');
  if (rest.length !== 2) return null;
  const role = rest[0];
  const industry = rest[1];

  if (!features.includes(feature) || !roles.includes(role) || !industries.includes(industry)) {
    return null;
  }

  return { feature, role, industry, slug };
}
