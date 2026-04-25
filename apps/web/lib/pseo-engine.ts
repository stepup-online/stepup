import escapeHtml from 'escape-html';

export const industries = [
  "retail", "manufacturing", "healthcare", "technology", "finance",
  "education", "real-estate", "construction", "hospitality", "logistics",
  "ecommerce", "marketing", "consulting", "non-profit", "legal"
];

export const roles = [
  "ceo", "cfo", "cto", "coo", "hr-manager", "sales-director",
  "marketing-manager", "product-manager", "accountant", "project-manager",
  "developer", "designer", "customer-support", "operations-manager", "admin"
];

export const competitors = [
  "sap", "oracle", "salesforce", "workday", "hubspot",
  "zoho", "freshworks", "netsuite", "quickbooks", "xero",
  "monday", "asana", "trello", "jira", "notion"
];

export const locations = [
  "new-york", "london", "san-francisco", "tokyo", "berlin",
  "singapore", "sydney", "toronto", "paris", "dubai",
  "mumbai", "bangalore", "delhi", "hyderabad", "chennai"
];

export const features = [
  "crm", "erp", "hris", "accounting", "project-management",
  "inventory-management", "analytics", "reporting", "billing", "invoicing",
  "expense-management", "time-tracking", "payroll", "recruitment", "onboarding"
];

export function generateSlugs(category: "blog" | "tutorials" | "solutions"): string[] {
  const slugs: string[] = [];

  if (category === "solutions") {
    // Generate solution pages
    industries.forEach(industry => {
      slugs.push(`stepup-for-${industry}`);
      features.forEach(feature => {
        slugs.push(`${feature}-software-for-${industry}`);
      });
    });

    roles.forEach(role => {
      slugs.push(`stepup-for-${role}`);
      features.forEach(feature => {
        slugs.push(`best-${feature}-tool-for-${role}`);
      });
    });

    competitors.forEach(competitor => {
      slugs.push(`stepup-vs-${competitor}`);
      slugs.push(`best-${competitor}-alternative`);
    });
  } else if (category === "blog" || category === "tutorials") {
    // Generate blog/tutorial pages
    features.forEach(feature => {
      slugs.push(`how-to-use-${feature}`);
      slugs.push(`ultimate-guide-to-${feature}`);
      slugs.push(`${feature}-best-practices`);

      industries.forEach(industry => {
        slugs.push(`${feature}-in-${industry}`);
      });
    });

    locations.forEach(location => {
      slugs.push(`business-software-in-${location}`);
      features.forEach(feature => {
        slugs.push(`${feature}-solutions-${location}`);
      });
    });
  }

  return slugs;
}

export function getSeoData(slug: string, category: "blog" | "tutorials" | "solutions") {
  const titleSlug = escapeHtml(slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' '));
  const keywordsStr = escapeHtml(slug.split('-').join(', '));

  return {
    title: `${titleSlug} | StepUp Business OS`,
    description: `Learn everything about ${titleSlug.toLowerCase()} with StepUp. The complete guide and software solution for your business needs.`,
    keywords: keywordsStr,
    content: `
      <h2>Introduction to ${titleSlug}</h2>
      <p>Welcome to our comprehensive guide on ${titleSlug.toLowerCase()}. In today's fast-paced business environment, having the right tools and strategies is crucial for success.</p>

      <h2>Why ${titleSlug} Matters</h2>
      <p>Whether you're a small startup or a large enterprise, understanding and implementing effective solutions for ${titleSlug.toLowerCase()} can significantly impact your bottom line.</p>

      <h2>How StepUp Helps</h2>
      <p>StepUp Business OS provides an all-in-one platform designed to streamline your operations. With our integrated tools, managing aspects related to ${titleSlug.toLowerCase()} has never been easier.</p>

      <h2>Key Benefits</h2>
      <ul>
        <li>Increased efficiency and productivity</li>
        <li>Better data insights and reporting</li>
        <li>Seamless collaboration across teams</li>
        <li>Cost-effective operations</li>
      </ul>

      <h2>Get Started Today</h2>
      <p>Ready to transform your business? Sign up for StepUp today and experience the difference.</p>
    `
  };
}
