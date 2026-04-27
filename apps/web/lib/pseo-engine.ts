export const industries = ["accounting", "manufacturing", "retail", "healthcare", "education", "real-estate", "construction", "software", "hospitality", "logistics", "finance", "marketing", "agriculture", "automotive", "consulting", "energy", "entertainment", "fashion", "food-beverage", "gaming", "insurance", "legal", "media", "non-profit", "pharmaceutical", "telecommunications", "transportation", "travel", "fitness", "beauty", "e-commerce", "architecture", "design", "events", "music", "photography", "publishing", "sports", "veterinary", "wellness", "aviation", "biotechnology", "chemicals", "defense", "electronics", "government", "mining", "robotics", "textiles", "utilities"];

export const roles = ["manager", "director", "ceo", "founder", "cfo", "cto", "cmo", "vp", "executive", "coordinator", "specialist", "analyst", "consultant", "administrator", "supervisor", "lead", "head", "officer", "partner", "owner", "freelancer", "contractor", "assistant", "president", "principal"];

export const competitors = ["zoho", "salesforce", "hubspot", "freshworks", "zendesk", "monday", "asana", "jira", "notion", "clickup", "airtable", "smartsheet", "wrike", "trello", "basecamp", "pipedrive", "copper", "insightly", "nimble", "nutshell", "keap", "activecampaign", "mailchimp", "sendinblue", "intercom", "drift", "gainsight", "totango", "churnzero", "clientuccess"];

export const features = ["crm", "erp", "hr", "payroll", "invoicing", "helpdesk", "ticketing", "analytics", "reporting", "automation", "scheduling", "booking", "inventory", "project-management", "task-management", "time-tracking", "document-management", "contract-management", "billing", "accounting", "marketing-automation", "email-marketing", "social-media-management", "live-chat", "customer-support", "lead-generation", "sales-pipeline", "quote-management", "expense-tracking", "onboarding"];


export function getPseoSlugs(): string[] {
  const slugs: string[] = [];

  for (const ind of industries) {
    for (const feat of features) {
      slugs.push(`/solutions/${feat}-for-${ind}`);
    }
  }

  for (const ind of industries) {
    for (const role of roles) {
      for (const feat of features) {
        slugs.push(`/blog/best-${feat}-for-${ind}-${role}`);
      }
    }
  }

  for (const feat of features) {
    for (const role of roles) {
      for (const ind of industries) {
        slugs.push(`/tutorials/how-${role}-can-use-${feat}-in-${ind}`);
      }
    }
  }

  for (const comp of competitors) {
    for (const feat of features) {
      for (const ind of industries) {
         slugs.push(`/blog/${comp}-alternative-for-${feat}-in-${ind}`);
      }
    }
  }

  for (const role of roles) {
    for (const feat of features) {
      for (const ind of industries) {
        slugs.push(`/solutions/${role}-${feat}-software-for-${ind}`);
      }
    }
  }

  for (const comp of competitors) {
    for (const feat of features) {
      slugs.push(`/blog/why-stepup-${feat}-beats-${comp}`);
    }
  }

  return slugs;
}

export function parsePseoSlug(slug: string) {
  // Try to extract useful keywords from the slug to use in metadata/content
  const words = slug.split('-');

  const foundIndustry = industries.find(i => slug.includes(i)) || "Business";
  const foundRole = roles.find(r => slug.includes(r)) || "Professional";
  const foundCompetitor = competitors.find(c => slug.includes(c)) || "Competitor";
  const foundFeature = features.find(f => slug.includes(f)) || "Software";

  return {
    industry: foundIndustry,
    role: foundRole,
    competitor: foundCompetitor,
    feature: foundFeature,
    titleWords: words.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
  };
}
