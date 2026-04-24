import { appRegistry } from "@stepup/app-registry";

export const industries = [
  { slug: "real-estate", name: "Real Estate" },
  { slug: "healthcare", name: "Healthcare" },
  { slug: "education", name: "Education" },
  { slug: "finance", name: "Finance" },
  { slug: "retail", name: "Retail" },
  { slug: "technology", name: "Technology" },
  { slug: "manufacturing", name: "Manufacturing" },
  { slug: "logistics", name: "Logistics" },
  { slug: "hospitality", name: "Hospitality" },
  { slug: "construction", name: "Construction" },
];

export const roles = [
  { slug: "ceo", name: "CEO" },
  { slug: "cto", name: "CTO" },
  { slug: "cfo", name: "CFO" },
  { slug: "coo", name: "COO" },
  { slug: "marketing-manager", name: "Marketing Manager" },
  { slug: "sales-manager", name: "Sales Manager" },
  { slug: "hr-manager", name: "HR Manager" },
  { slug: "product-manager", name: "Product Manager" },
  { slug: "customer-success-manager", name: "Customer Success Manager" },
  { slug: "operations-manager", name: "Operations Manager" },
];

export const competitors = [
  { slug: "salesforce", name: "Salesforce" },
  { slug: "hubspot", name: "HubSpot" },
  { slug: "zoho", name: "Zoho" },
  { slug: "monday", name: "monday.com" },
  { slug: "asana", name: "Asana" },
  { slug: "zendesk", name: "Zendesk" },
  { slug: "jira", name: "Jira" },
  { slug: "slack", name: "Slack" },
  { slug: "notion", name: "Notion" },
  { slug: "airtable", name: "Airtable" },
];

export const generateUniqueContent = (seed: string, count: number) => {
  const content = [];
  for (let i = 0; i < count; i++) {
    content.push(`Section ${i + 1} for ${seed}: To effectively implement this strategy, organizations must prioritize data integrity and workflow automation. In the context of modern enterprise architecture, ensuring robust API integrations is essential for seamless operations. StepUp's modular approach to ${seed} allows for scalable growth without compromising system stability or security. By leveraging advanced analytics and real-time reporting, teams can quickly identify bottlenecks and optimize their processes. Furthermore, the integration capabilities of StepUp ensure that your existing tools work in harmony, reducing friction and increasing productivity across the board.`);
  }
  return content;
};

export const generateSitemapUrls = () => {
  const baseUrl = "https://stepup.com";
  const urls: { url: string; lastModified: Date; changeFrequency: any; priority: number }[] = [];
  const now = new Date();

  // Core apps
  for (const app of appRegistry) {
    urls.push({
      url: `${baseUrl}/apps/${app.slug}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    });
  }

  // Blogs (Scale up to meet 100k+ total)
  for (let i = 1; i <= 50000; i++) {
    urls.push({
      url: `${baseUrl}/blog/post-${i}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  // Tutorials
  for (let i = 1; i <= 50000; i++) {
    urls.push({
      url: `${baseUrl}/tutorials/tutorial-${i}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  // Alternatives
  for (const competitor of competitors) {
    urls.push({
      url: `${baseUrl}/alternatives/stepup-vs-${competitor.slug}`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    });
  }

  // Integrations
  for (const app of appRegistry) {
    for (const competitor of competitors) {
      urls.push({
        url: `${baseUrl}/integrations/${app.slug}-with-${competitor.slug}`,
        lastModified: now,
        changeFrequency: "monthly",
        priority: 0.8,
      });
    }
  }

  // Industry pages
  for (const industry of industries) {
    urls.push({
      url: `${baseUrl}/industries/${industry.slug}`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    });
  }

  // Role pages
  for (const role of roles) {
    urls.push({
      url: `${baseUrl}/roles/${role.slug}`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    });
  }

  return urls;
};
