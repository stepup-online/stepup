export const industries = [
  "accounting", "manufacturing", "retail", "healthcare", "education", "real-estate",
  "construction", "logistics", "technology", "finance", "hospitality", "automotive",
  "agriculture", "energy", "entertainment", "telecom", "agency", "non-profit",
  "e-commerce", "fitness", "legal", "consulting", "marketing", "insurance", "events"
];

export const roles = [
  "ceo", "cfo", "coo", "cto", "cmo", "founder", "owner", "director", "manager",
  "administrator", "specialist", "coordinator", "analyst", "consultant", "freelancer",
  "executive", "vp", "head", "lead", "supervisor", "officer", "president", "partner"
];

export const topics = [
  "erp", "crm", "hr", "payroll", "accounting", "inventory", "invoicing", "billing",
  "project-management", "marketing", "sales", "customer-support", "analytics", "reporting",
  "collaboration", "communication", "document-management", "time-tracking", "expense-management",
  "supply-chain", "procurement", "asset-management", "helpdesk", "ticketing", "live-chat"
];

export const modifiers = [
  "guide", "best-practices", "strategy", "tips", "hacks", "trends", "future", "mistakes",
  "checklist", "template", "software", "tools", "platform", "system", "app", "solution",
  "review", "comparison", "alternatives", "vs", "pricing", "cost", "roi", "implementation",
  "integration", "automation", "workflow", "dashboard", "metrics", "kpi", "optimization"
];

export const features = [
  "automated-invoicing", "multi-currency", "tax-compliance", "bank-reconciliation",
  "financial-reporting", "inventory-tracking", "order-management", "supplier-management",
  "purchase-orders", "employee-self-service", "leave-management", "attendance-tracking",
  "payroll-processing", "performance-reviews", "recruitment", "onboarding",
  "lead-management", "pipeline-tracking", "email-campaigns", "social-media-management",
  "helpdesk-ticketing", "knowledge-base", "live-chat", "customer-feedback",
  "project-planning", "task-management", "time-tracking", "resource-allocation",
  "budgeting", "expense-tracking", "document-sharing", "team-collaboration"
];

export const competitors = [
  "zoho", "salesforce", "hubspot", "quickbooks", "xero", "freshbooks", "sap", "oracle",
  "netsuite", "monday", "asana", "trello", "jira", "zendesk", "freshdesk", "intercom",
  "mailchimp", "activecampaign", "klaviyo", "shopify", "woocommerce", "magento",
  "bamboo-hr", "gusto", "rippling", "deel", "slack", "microsoft-teams", "google-workspace",
  "notion", "airtable", "clickup", "wrike", "smartsheet", "basecamp", "pipedrive"
];

export function parseSlug(slug: string) {
  const parts = slug.split("-");
  return {
    parts,
    title: parts.map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(" ")
  };
}

export function getTotalBlogPages(): number {
  return industries.length * roles.length * topics.length * modifiers.length;
}

export function getBlogSlug(index: number): string {
  const modIdx = index % modifiers.length;
  let temp = Math.floor(index / modifiers.length);
  const topIdx = temp % topics.length;
  temp = Math.floor(temp / topics.length);
  const rolIdx = temp % roles.length;
  const indIdx = Math.floor(temp / roles.length);

  return `the-ultimate-${topics[topIdx]}-${modifiers[modIdx]}-for-${roles[rolIdx]}-in-${industries[indIdx]}`;
}

export function getTotalTutorialPages(): number {
  return features.length * industries.length * roles.length;
}

export function getTutorialSlug(index: number): string {
  const rolIdx = index % roles.length;
  let temp = Math.floor(index / roles.length);
  const indIdx = temp % industries.length;
  const featIdx = Math.floor(temp / industries.length);

  return `how-to-use-${features[featIdx]}-in-${industries[indIdx]}-for-${roles[rolIdx]}`;
}

export function getTotalSolutionPages(): number {
  return competitors.length * industries.length * roles.length;
}

export function getSolutionSlug(index: number): string {
  const rolIdx = index % roles.length;
  let temp = Math.floor(index / roles.length);
  const indIdx = temp % industries.length;
  const compIdx = Math.floor(temp / industries.length);

  return `${competitors[compIdx]}-alternative-for-${industries[indIdx]}-${roles[rolIdx]}`;
}
