import { appRegistry } from "@stepup/app-registry";

export const industries = [
  "retail",
  "manufacturing",
  "healthcare",
  "education",
  "real-estate",
  "construction",
  "software",
  "agency",
  "hospitality",
  "logistics",
];

export const roles = [
  "ceo",
  "cfo",
  "coo",
  "cto",
  "hr-manager",
  "sales-manager",
  "marketing-manager",
  "project-manager",
  "accountant",
  "founder",
];

export const competitors = [
  "zoho",
  "freshworks",
  "salesforce",
  "hubspot",
  "quickbooks",
  "tally",
  "slack",
  "teams",
  "jira",
  "monday",
];

export const getTutorialSlugs = () => {
  const slugs: string[] = [];
  appRegistry.forEach((app) => {
    roles.forEach((role) => {
      slugs.push(`how-${role}s-use-${app.slug}`);
    });
  });
  return slugs;
};

export const getAlternativeSlugs = () => {
  const slugs: string[] = [];
  appRegistry.forEach((app) => {
    competitors.forEach((competitor) => {
      slugs.push(`${app.slug}-vs-${competitor}`);
    });
  });
  return slugs;
};

export const getIntegrationSlugs = () => {
  const slugs: string[] = [];
  appRegistry.forEach((app) => {
    competitors.forEach((competitor) => {
      slugs.push(`integrate-${app.slug}-with-${competitor}`);
    });
  });
  return slugs;
};

export const getIndustrySlugs = () => {
  const slugs: string[] = [];
  appRegistry.forEach((app) => {
    industries.forEach((industry) => {
      slugs.push(`${app.slug}-for-${industry}`);
    });
  });
  return slugs;
};
