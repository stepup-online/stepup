export const industries = [
  "retail", "healthcare", "finance", "manufacturing", "education", "real-estate", "technology", "logistics", "hospitality", "construction",
  "agriculture", "energy", "entertainment", "telecom", "media", "automotive", "aerospace", "defense", "pharmaceuticals", "biotechnology",
  "insurance", "banking", "ecommerce", "wholesale", "mining", "chemicals", "food-and-beverage", "apparel", "furniture", "electronics",
  "software", "hardware", "consulting", "legal", "accounting", "marketing", "advertising", "public-relations", "non-profit", "government",
  "transportation", "travel", "fitness", "wellness", "beauty", "sports", "gaming", "art", "music", "publishing"
];

export const roles = [
  "manager", "director", "vp", "c-level", "founder", "ceo", "cto", "cfo", "coo", "cmo",
  "developer", "engineer", "designer", "architect", "analyst", "scientist", "researcher", "consultant", "specialist", "coordinator",
  "administrator", "assistant", "associate", "intern", "freelancer", "contractor", "supervisor", "lead", "head", "principal",
  "partner", "owner", "president", "board-member", "investor", "advisor", "mentor", "coach", "trainer", "teacher",
  "student", "alumni", "volunteer", "activist", "organizer", "leader", "pioneer", "innovator", "creator", "maker"
];

export const competitors = [
  "salesforce", "hubspot", "zoho", "freshworks", "zendesk", "intercom", "drift", "pipedrive", "copper", "insightly",
  "monday", "asana", "trello", "jira", "clickup", "wrike", "smartsheet", "notion", "airtable", "coda",
  "slack", "teams", "zoom", "meet", "webex", "gotomeeting", "bluejeans", "chime", "skype", "discord",
  "stripe", "paypal", "square", "adyen", "braintree", "authorize-net", "2checkout", "wepay", "klarna", "afterpay"
];

export function getSlugData(slug: string) {
  const match = slug.match(/^ultimate-guide-for-(.+)-in-(.+)-to-switch-from-(.+)$/);

  let role = "";
  let industry = "";
  let competitor = "";

  if (match && match.length === 4) {
    role = match[1];
    industry = match[2];
    competitor = match[3];
  } else {
    const parts = slug.split("-");
    industry = parts[0] || "";
    role = parts[1] || "";
    competitor = parts[3] || "";
  }

  // Validate that the parsed values actually exist in our allowed arrays
  if (!roles.includes(role) || !industries.includes(industry) || !competitors.includes(competitor)) {
    return { industry: null, role: null, competitor: null };
  }

  return { industry, role, competitor };
}
