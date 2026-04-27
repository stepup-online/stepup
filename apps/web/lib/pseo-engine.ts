export const industries = [
  "retail", "manufacturing", "healthcare", "education", "finance", "technology", "real-estate", "hospitality",
  "logistics", "construction", "agriculture", "automotive", "energy", "telecommunications", "media", "entertainment",
  "legal", "consulting", "non-profit", "government", "pharmaceuticals", "insurance", "aerospace", "defense",
  "fashion", "food-and-beverage", "travel", "fitness", "beauty", "gaming"
]; // 30

export const roles = [
  "admin", "manager", "director", "executive", "developer", "designer", "marketer", "sales",
  "support", "hr", "finance", "operations", "product", "engineering", "qa", "data",
  "analyst", "consultant", "freelancer", "founder", "ceo", "cto", "cmo", "cfo",
  "coo", "cio", "vp", "head", "lead", "specialist"
]; // 30

export const competitors = [
  "zoho", "freshworks", "salesforce", "hubspot", "monday", "clickup", "asana", "jira",
  "notion", "airtable", "smartsheet", "wrike", "trello", "basecamp", "slack", "microsoft-teams",
  "google-workspace", "zendesk", "intercom", "drift", "mailchimp", "activecampaign", "klaviyo", "shopify",
  "woocommerce", "magento", "bigcommerce", "stripe", "paypal", "square"
]; // 30

export const products = [
  "crm", "erp", "hr", "payroll", "invoicing", "desk", "mail", "chat",
  "projects", "documents", "tables", "writer", "meet", "calendar", "analytics", "reports",
  "books", "gst", "inventory", "purchase", "automate", "flow", "space", "pulse",
  "survey", "knowledge-base", "live-chat", "field-service", "build", "sites"
]; // 30

// 30 industries * 30 roles * 30 products = 27,000 blog slugs
// 30 products * 30 industries = 900 features slugs
// 30 competitors * 30 products = 900 alternatives slugs
// 30 products * 30 roles = 900 tutorial slugs
// Total ~ 30,000+. We can expand this. Let's add more formats to blog.

export const blogFormats = [
  "how-[role]s-in-[industry]-use-[product]",
  "ultimate-guide-to-[product]-for-[industry]",
  "why-[industry]-needs-[product]",
  "[product]-best-practices-for-[role]s",
  "top-10-[product]-tips-for-[industry]"
];

export function generateAllBlogSlugs(): string[] {
  const slugs: string[] = [];
  for (const industry of industries) {
    for (const product of products) {
      slugs.push(`ultimate-guide-to-${product}-for-${industry}`);
      slugs.push(`why-${industry}-needs-${product}`);
      slugs.push(`top-10-${product}-tips-for-${industry}`);
      for (const role of roles) {
        slugs.push(`how-${role}s-in-${industry}-use-${product}`);
        slugs.push(`${product}-best-practices-for-${role}s`);
      }
    }
  }
  return slugs; // 30 * 30 * 3 + 30 * 30 * 30 * 2 = 2,700 + 54,000 = 56,700
}

export function generateAllAlternativeSlugs(): string[] {
  const slugs: string[] = [];
  for (const competitor of competitors) {
    slugs.push(`${competitor}-alternative`);
    for (const product of products) {
      slugs.push(`${competitor}-${product}-alternative`);
    }
  }
  return slugs; // 30 + 900 = 930
}

export function generateAllFeatureSlugs(): string[] {
  const slugs: string[] = [];
  for (const product of products) {
    slugs.push(`${product}-software`);
    for (const industry of industries) {
      slugs.push(`${product}-for-${industry}`);
    }
  }
  return slugs; // 30 + 900 = 930
}

export function generateAllSolutionSlugs(): string[] {
  const slugs: string[] = [];
  for (const industry of industries) {
    slugs.push(`industry-${industry}`);
  }
  for (const role of roles) {
    slugs.push(`role-${role}`);
  }
  return slugs; // 60
}

export function generateAllTutorialSlugs(): string[] {
  const slugs: string[] = [];
  for (const product of products) {
    slugs.push(`getting-started-with-${product}`);
    slugs.push(`advanced-${product}-tips`);
    for (const role of roles) {
      slugs.push(`${product}-tutorial-for-${role}s`);
    }
  }
  return slugs; // 60 + 900 = 960
}

export function getAllRoutes(): string[] {
  const routes: string[] = [];
  generateAllBlogSlugs().forEach(slug => routes.push(`/blog/${slug}`));
  generateAllAlternativeSlugs().forEach(slug => routes.push(`/alternatives/${slug}`));
  generateAllFeatureSlugs().forEach(slug => routes.push(`/features/${slug}`));
  generateAllSolutionSlugs().forEach(slug => routes.push(`/solutions/${slug}`));
  generateAllTutorialSlugs().forEach(slug => routes.push(`/tutorials/${slug}`));
  return routes;
}
