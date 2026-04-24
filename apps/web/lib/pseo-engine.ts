import { appRegistry } from "@stepup/app-registry";

export const industries = [
  "healthcare", "finance", "education", "retail", "manufacturing", "technology", "real-estate", "hospitality", "construction", "logistics", "non-profit", "government", "media", "entertainment", "telecommunications", "energy", "agriculture", "automotive", "pharmaceuticals", "legal"
];

export const roles = [
  "manager", "developer", "designer", "marketer", "sales", "hr", "support", "executive", "admin", "consultant", "freelancer", "founder", "student", "teacher", "engineer", "analyst", "accountant", "writer", "director", "vp"
];

export const competitors = [
  "salesforce", "hubspot", "zendesk", "zoho", "freshworks", "jira", "asana", "monday", "clickup", "notion", "airtable", "slack", "microsoft-teams", "google-workspace", "mailchimp", "shopify", "wordpress", "wix", "squarespace", "intercom"
];

export const features = [
  "automation", "collaboration", "analytics", "reporting", "crm", "erp", "hris", "project-management", "marketing", "sales", "support", "finance", "billing", "invoicing", "inventory", "ecommerce", "website-builder", "booking", "scheduling", "messaging"
];

export function getTutorialPaths() {
  const paths = [];
  for (const app of appRegistry) {
    for (const role of roles) {
      paths.push(`how-to-use-${app.slug}-for-${role}s`);
    }
  }
  return paths;
}

export function getAlternativePaths() {
  const paths = [];
  for (const app of appRegistry) {
    for (const comp of competitors) {
      paths.push(`${app.slug}-vs-${comp}`);
    }
  }
  return paths;
}

export function getIntegrationPaths() {
  const paths = [];
  for (const app of appRegistry) {
    for (const comp of competitors) {
      paths.push(`how-to-integrate-${app.slug}-with-${comp}`);
    }
  }
  return paths;
}

export function getBlogPaths() {
  const paths = [];
  for (const app of appRegistry) {
    for (const ind of industries) {
      paths.push(`best-${app.slug}-for-${ind}-industry`);
    }
  }
  return paths;
}

export function getAllRoutes() {
  const routes: string[] = [];

  getTutorialPaths().forEach(p => routes.push(`/tutorials/${p}`));
  getAlternativePaths().forEach(p => routes.push(`/alternatives/${p}`));
  getIntegrationPaths().forEach(p => routes.push(`/integrations/${p}`));
  getBlogPaths().forEach(p => routes.push(`/blog/${p}`));

  return routes;
}
