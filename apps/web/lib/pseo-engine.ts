export const industries = [
  "retail", "healthcare", "finance", "manufacturing", "education",
  "technology", "real-estate", "hospitality", "construction", "transportation",
  "logistics", "agriculture", "energy", "telecommunications", "media",
  "entertainment", "automotive", "aerospace", "pharmaceuticals", "biotechnology",
  "food-and-beverage", "apparel", "furniture", "chemicals", "mining",
  "insurance", "legal", "accounting", "consulting", "marketing", "non-profit"
];

export const roles = [
  "ceo", "cfo", "cto", "cmo", "coo",
  "founder", "manager", "director", "vp", "president",
  "engineer", "developer", "designer", "marketer", "salesperson",
  "accountant", "analyst", "consultant", "hr", "recruiter",
  "support", "admin", "assistant", "technician", "specialist",
  "coordinator", "supervisor", "executive", "lead", "architect", "strategist"
];

export const competitors = [
  "salesforce", "hubspot", "zoho", "freshworks", "zendesk",
  "monday", "asana", "trello", "jira", "clickup",
  "notion", "airtable", "smartsheet", "wrike", "basecamp",
  "slack", "microsoft-teams", "google-workspace", "zoom", "webex",
  "mailchimp", "klaviyo", "activecampaign", "intercom", "drift",
  "shopify", "woocommerce", "magento", "bigcommerce", "wix", "squarespace"
];

export const features = [
  "crm", "helpdesk", "live-chat", "knowledge-base", "surveys",
  "marketing-automation", "email-marketing", "sms-marketing", "landing-pages", "analytics",
  "reporting", "dashboards", "workflows", "integrations", "api",
  "mobile-app", "scheduling", "billing", "invoicing", "payments",
  "inventory", "project-management", "task-management", "time-tracking", "collaboration",
  "document-management", "signatures", "portals", "security", "compliance", "sso"
];

export const actions = [
  "how-to-setup", "best-practices", "alternatives", "vs", "review",
  "pricing", "features", "integrations", "support", "migration",
  "onboarding", "training", "certification", "implementation", "customization",
  "optimization", "scaling", "security", "compliance", "roi",
  "case-studies", "testimonials", "webinars", "events", "podcast",
  "newsletter", "community", "forum", "blog", "tutorials", "guides"
];

export function getBlogSlug(industryIndex: number, roleIndex: number, actionIndex: number): string {
  return `${actions[actionIndex]}-${industries[industryIndex]}-${roles[roleIndex]}`;
}

export function getTutorialSlug(featureIndex: number, actionIndex: number): string {
  return `${actions[actionIndex]}-${features[featureIndex]}`;
}

export function getSolutionSlug(competitorIndex: number, industryIndex: number): string {
  return `stepup-vs-${competitors[competitorIndex]}-for-${industries[industryIndex]}`;
}

export function parseBlogSlug(slug: string) {
  for (let i = 0; i < industries.length; i++) {
    for (let r = 0; r < roles.length; r++) {
      for (let a = 0; a < actions.length; a++) {
        if (slug === getBlogSlug(i, r, a)) {
          return { industry: industries[i], role: roles[r], action: actions[a] };
        }
      }
    }
  }
  return null;
}

export function parseTutorialSlug(slug: string) {
  for (let f = 0; f < features.length; f++) {
    for (let a = 0; a < actions.length; a++) {
      if (slug === getTutorialSlug(f, a)) {
        return { feature: features[f], action: actions[a] };
      }
    }
  }
  return null;
}

export function parseSolutionSlug(slug: string) {
  for (let c = 0; c < competitors.length; c++) {
    for (let i = 0; i < industries.length; i++) {
      if (slug === getSolutionSlug(c, i)) {
        return { competitor: competitors[c], industry: industries[i] };
      }
    }
  }
  return null;
}
