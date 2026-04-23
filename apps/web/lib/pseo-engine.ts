export const industries = [
  "healthcare", "retail", "manufacturing", "education", "real-estate", "technology",
  "finance", "hospitality", "logistics", "construction", "non-profit", "agency",
  "agriculture", "aerospace", "automotive", "biotechnology", "chemical", "consulting",
  "defense", "energy", "entertainment", "environmental", "food-beverage", "gaming",
  "government", "insurance", "legal", "media", "mining", "pharmaceutical", "printing",
  "telecommunications", "transportation", "travel", "utilities", "veterinary", "wholesale",
  "apparel", "architecture", "aviation", "banking", "civil-engineering", "design", "ecommerce",
  "fitness", "furniture", "maritime", "music", "publishing", "sports", "textiles"
].map(slug => ({
  slug,
  name: slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
}));

export const roles = [
  "ceo", "cfo", "cto", "coo", "cmo", "founder", "manager", "director", "vp", "administrator",
  "analyst", "assistant", "associate", "consultant", "coordinator", "engineer", "executive",
  "specialist", "supervisor", "technician", "developer", "designer", "architect", "accountant",
  "auditor", "bookkeeper", "controller", "planner", "buyer", "merchandiser", "recruiter",
  "trainer", "writer", "editor", "producer", "agent", "broker", "investigator", "inspector",
  "dispatcher", "operator", "mechanic", "electrician", "plumber", "carpenter", "welder",
  "driver", "pilot", "captain", "chef", "nurse", "doctor"
].map(slug => ({
  slug,
  name: slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
}));

export const competitors = [
  "zoho", "google-workspace", "microsoft-365", "salesforce", "hubspot", "monday", "clickup", "asana",
  "notion", "airtable", "jira", "trello", "slack", "teams", "quickbooks", "xero", "freshbooks",
  "wave", "sap", "oracle", "netsuite", "workday", "bamboo-hr", "gusto", "rippling", "deel",
  "zendesk", "freshdesk", "intercom", "front", "gorgias", "shopify", "woocommerce", "magento",
  "mailchimp", "klaviyo", "active-campaign", "sendgrid", "twilio", "stripe", "square", "paypal"
].map(slug => ({
  slug,
  name: slug.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
}));


export function getIndustryBySlug(slug: string) {
  return industries.find((ind) => ind.slug === slug);
}

export function getRoleBySlug(slug: string) {
  return roles.find((role) => role.slug === slug);
}

export function getCompetitorBySlug(slug: string) {
  return competitors.find((comp) => comp.slug === slug);
}

export function generateRolePseoContent(appName: string, appDescription: string, industryName: string, roleName: string) {
  return `
## Why every ${roleName} in ${industryName} needs ${appName}

As a **${roleName}** operating in the **${industryName}** sector, your time is your most valuable asset. The daily friction of jumping between disconnected tools drains productivity and introduces critical errors.

**${appName}** is engineered specifically to solve this. It acts as your command center, allowing you to streamline tasks without sacrificing control.

### How ${appName} elevates the ${roleName} role

1. **Automate the repetitive:** Offload manual data entry and routine follow-ups so you can focus on high-leverage decisions.
2. **Built for ${industryName} compliance:** Securely handle data with enterprise-grade protections that meet strict industry standards.
3. **Total ecosystem integration:** Because ${appName} is part of the StepUp Business OS, any data you capture flows instantly to your finance, HR, and operations teams.

### Core capabilities

${appDescription}

### Next steps

Stop managing software and start managing outcomes. Bring the power of StepUp to your ${industryName} team today.
  `;
}

export function generateCompetitorPseoContent(competitorName: string) {
  return `
## Why businesses are switching from ${competitorName} to StepUp

For years, companies relied on **${competitorName}** to manage critical operations. But as teams grow, the limitations of standalone tools become obvious: data silos, expensive integrations, and fragmented workflows.

StepUp is not just an alternative to ${competitorName}; it is a complete **Business OS**.

### The StepUp Advantage over ${competitorName}

1. **Unified Data Model:** StepUp runs 78 interconnected apps on a single database. When you update a record in CRM, your billing and support teams see it instantly. No Zapier required.
2. **Predictable Pricing:** Stop paying per-user, per-module fees that penalize growth.
3. **Built-in AI:** Every StepUp module includes native AI assistance, whereas legacy platforms bolt it on as an expensive afterthought.

### Ready to migrate?

Our dedicated migration team can port your historical data from ${competitorName} directly into StepUp with zero downtime.
  `;
}

export function generatePseoContent(appName: string, appDescription: string, industryName: string) {
  return `
## How ${appName} transforms the ${industryName} industry

In the fast-paced world of ${industryName}, having the right tools is critical to staying ahead of the competition. **${appName}** is designed to streamline your workflows, reduce manual errors, and scale with your business.

### Why ${industryName} businesses choose ${appName}

1. **Tailored Workflows:** Whether you are managing clients, handling inventory, or running payroll, ${appName} adapts to the unique needs of the ${industryName} sector.
2. **Seamless Integration:** ${appName} integrates effortlessly with the broader StepUp Business OS, ensuring that your data flows naturally between departments.
3. **Data Security:** We understand that ${industryName} companies handle sensitive data. StepUp provides enterprise-grade security to keep your information safe.

### Core capabilities

${appDescription}

### Get started today

Stop relying on fragmented tools and spreadsheets. Bring your ${industryName} business into the future with StepUp Business OS and ${appName}.
  `;
}
