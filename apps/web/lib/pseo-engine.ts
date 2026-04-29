export const industries = [
  "healthcare", "finance", "education", "retail", "manufacturing", "real-estate", "technology", "hospitality", "logistics", "construction", "legal", "agriculture",
  "automotive", "aerospace", "defense", "energy", "entertainment", "telecommunications", "pharmaceutical", "biotechnology", "chemical", "food-and-beverage",
  "textile", "mining", "utilities", "transportation", "media", "non-profit", "government", "ecommerce", "insurance", "banking", "fitness", "wellness",
  "beauty", "fashion", "travel", "tourism", "sports", "gaming", "music", "art", "design", "photography", "videography", "publishing", "journalism",
  "advertising", "public-relations", "human-resources"
];

export const roles = [
  "managers", "executives", "directors", "founders", "consultants", "specialists", "freelancers", "agencies", "startups", "enterprises",
  "small-businesses", "mid-market", "corporations", "non-profits", "schools", "universities", "hospitals", "clinics", "restaurants", "hotels",
  "retailers", "wholesalers", "distributors", "manufacturers", "developers", "designers", "marketers", "sales-professionals", "customer-support", "hr-professionals",
  "accountants", "lawyers", "doctors", "nurses", "teachers", "professors", "students", "researchers", "scientists", "engineers",
  "architects", "contractors", "builders", "plumbers", "electricians", "mechanics", "technicians", "drivers", "pilots", "captains"
];

export const competitors = [
  "salesforce", "hubspot", "zoho", "freshworks", "zendesk", "monday", "asana", "jira", "trello", "clickup",
  "notion", "airtable", "smartsheet", "wrike", "basecamp", "slack", "microsoft-teams", "google-workspace", "zoom", "webex",
  "mailchimp", "activecampaign", "klaviyo", "shopify", "woocommerce", "magento", "bigcommerce", "stripe", "paypal", "square"
];

export const features = [
  "crm", "erp", "hris", "marketing-automation", "sales-tracking", "project-management", "customer-support", "billing", "inventory-management", "analytics",
  "reporting", "dashboard", "collaboration", "communication", "document-management", "file-sharing", "time-tracking", "expense-management", "invoicing", "payment-processing",
  "appointment-scheduling", "event-management", "survey", "feedback", "learning-management", "knowledge-base", "live-chat", "chatbot", "social-media-management", "seo"
];

export const locations = [
  "new-york", "los-angeles", "chicago", "houston", "phoenix", "philadelphia", "san-antonio", "san-diego", "dallas", "san-jose",
  "london", "paris", "berlin", "madrid", "rome", "tokyo", "beijing", "shanghai", "sydney", "melbourne",
  "toronto", "vancouver", "montreal", "mumbai", "delhi", "bangalore", "dubai", "singapore", "hong-kong", "seoul",
  "sao-paulo", "buenos-aires", "mexico-city", "cape-town", "johannesburg", "cairo", "istanbul", "moscow", "kiev", "warsaw",
  "amsterdam", "brussels", "vienna", "zurich", "geneva", "stockholm", "oslo", "copenhagen", "helsinki", "dublin"
];

export const TOTAL_SLUGS = 126000;

export function getSlugByIndex(index: number): string {
  if (index < 0 || index >= TOTAL_SLUGS) {
    throw new Error("Index out of bounds");
  }

  // 1. feature-for-industry: 30 * 50 = 1500
  let offset = 0;
  let range = features.length * industries.length; // 1500
  if (index < offset + range) {
    const idx = index - offset;
    const featureIdx = Math.floor(idx / industries.length);
    const industryIdx = idx % industries.length;
    return `${features[featureIdx]}-for-${industries[industryIdx]}`;
  }

  // 2. feature-for-role: 30 * 50 = 1500
  offset += range;
  range = features.length * roles.length; // 1500
  if (index < offset + range) {
    const idx = index - offset;
    const featureIdx = Math.floor(idx / roles.length);
    const roleIdx = idx % roles.length;
    return `${features[featureIdx]}-for-${roles[roleIdx]}`;
  }

  // 3. competitor-alternative-for-industry: 30 * 50 = 1500
  offset += range;
  range = competitors.length * industries.length; // 1500
  if (index < offset + range) {
    const idx = index - offset;
    const competitorIdx = Math.floor(idx / industries.length);
    const industryIdx = idx % industries.length;
    return `${competitors[competitorIdx]}-alternative-for-${industries[industryIdx]}`;
  }

  // 4. feature-for-industry-in-location: 30 * 50 * 50 = 75000
  offset += range;
  range = features.length * industries.length * locations.length; // 75000
  if (index < offset + range) {
    const idx = index - offset;
    const featureIdx = Math.floor(idx / (industries.length * locations.length));
    const remainder = idx % (industries.length * locations.length);
    const industryIdx = Math.floor(remainder / locations.length);
    const locationIdx = remainder % locations.length;
    return `${features[featureIdx]}-for-${industries[industryIdx]}-in-${locations[locationIdx]}`;
  }

  // 5. competitor-alternative-in-location: 30 * 50 = 1500
  offset += range;
  range = competitors.length * locations.length; // 1500
  if (index < offset + range) {
    const idx = index - offset;
    const competitorIdx = Math.floor(idx / locations.length);
    const locationIdx = idx % locations.length;
    return `${competitors[competitorIdx]}-alternative-in-${locations[locationIdx]}`;
  }

  // 6. feature-vs-competitor-for-industry: 30 * 30 * 50 = 45000
  offset += range;
  range = features.length * competitors.length * industries.length; // 45000
  if (index < offset + range) {
    const idx = index - offset;
    const featureIdx = Math.floor(idx / (competitors.length * industries.length));
    const remainder = idx % (competitors.length * industries.length);
    const competitorIdx = Math.floor(remainder / industries.length);
    const industryIdx = remainder % industries.length;
    return `${features[featureIdx]}-vs-${competitors[competitorIdx]}-for-${industries[industryIdx]}`;
  }

  throw new Error("Slug generation logic error");
}

export function generateSlugs(limit: number, offset: number): string[] {
  const slugs: string[] = [];
  const end = Math.min(offset + limit, TOTAL_SLUGS);
  for (let i = offset; i < end; i++) {
    slugs.push(getSlugByIndex(i));
  }
  return slugs;
}

export function parseSlug(slug: string): { title: string; description: string } {
  const words = slug.split("-");
  const unhyphenate = (str: string) => str.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());

  if (slug.includes("-alternative-for-")) {
    const parts = slug.split("-alternative-for-");
    const competitor = unhyphenate(parts[0]!);
    const industry = unhyphenate(parts[1]!);
    return {
      title: `${competitor} Alternative for ${industry} | StepUp`,
      description: `Discover the best ${competitor} alternative for the ${industry} industry. StepUp provides advanced features tailored to your needs.`
    };
  }

  if (slug.includes("-alternative-in-")) {
    const parts = slug.split("-alternative-in-");
    const competitor = unhyphenate(parts[0]!);
    const location = unhyphenate(parts[1]!);
    return {
      title: `${competitor} Alternative in ${location} | StepUp`,
      description: `Looking for a ${competitor} alternative in ${location}? StepUp offers better performance and value for businesses locally.`
    };
  }

  if (slug.includes("-vs-") && slug.includes("-for-")) {
    const parts1 = slug.split("-vs-");
    const feature = unhyphenate(parts1[0]!);
    const parts2 = parts1[1]!.split("-for-");
    const competitor = unhyphenate(parts2[0]!);
    const industry = unhyphenate(parts2[1]!);
    return {
      title: `${feature}: StepUp vs ${competitor} for ${industry} | StepUp`,
      description: `Compare ${feature} capabilities between StepUp and ${competitor} designed for the ${industry} industry.`
    };
  }

  if (slug.includes("-for-") && slug.includes("-in-")) {
    const parts1 = slug.split("-for-");
    const feature = unhyphenate(parts1[0]!);
    const parts2 = parts1[1]!.split("-in-");
    const industry = unhyphenate(parts2[0]!);
    const location = unhyphenate(parts2[1]!);
    return {
      title: `${feature} for ${industry} in ${location} | StepUp`,
      description: `Get the best ${feature} solution for the ${industry} industry in ${location}. StepUp streamlines your operations.`
    };
  }

  if (slug.includes("-for-")) {
    const parts = slug.split("-for-");
    const feature = unhyphenate(parts[0]!);
    const target = unhyphenate(parts[1]!);
    return {
      title: `${feature} for ${target} | StepUp`,
      description: `Powerful ${feature} software tailored specifically for ${target}. Boost your productivity with StepUp.`
    };
  }

  return {
    title: `${unhyphenate(slug)} | StepUp Blog`,
    description: `Read all about ${unhyphenate(slug)} on the StepUp blog.`
  };
}
