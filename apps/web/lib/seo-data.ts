export const roles = [
  "ceo",
  "cfo",
  "coo",
  "cmo",
  "cto",
  "chro",
  "cio",
  "manager",
  "director",
  "founder",
  "owner",
  "consultant",
  "freelancer",
  "specialist",
  "coordinator",
  "analyst"
];

export const apps = [
  "mail",
  "chat",
  "meet",
  "calendar",
  "analytics",
  "reports",
  "books",
  "gst",
  "invoicing",
  "payroll",
  "spend",
  "budget",
  "bank-recon",
  "inventory",
  "purchase",
  "manufacturing",
  "quality",
  "hr-core",
  "recruit",
  "attendance",
  "leave",
  "appraisals",
  "learning",
  "desk",
  "knowledge-base",
  "live-chat",
  "field-service",
  "survey",
  "campaigns",
  "sms-whatsapp",
  "social-media",
  "events",
  "website-builder",
  "store",
  "booking",
  "projects",
  "timesheets",
  "documents",
  "automate",
  "studio",
  "tables",
  "space",
  "pulse",
  "vault",
  "directory",
  "assist",
  "checkout",
  "billing",
  "webinar",
  "landing-page",
  "page-sense",
  "writer",
  "sheet",
  "show",
  "sign",
  "notebook",
  "todo",
  "build",
  "mcp-server",
  "flow",
  "contracts",
  "pocket",
  "connect",
  "lens",
  "browser",
  "voice",
  "music"
];

export const industries = [
  "technology",
  "software",
  "saas",
  "healthcare",
  "medical",
  "dental",
  "pharmacy",
  "finance",
  "accounting",
  "banking",
  "insurance",
  "education",
  "school",
  "university",
  "elearning",
  "retail",
  "ecommerce",
  "store",
  "shop",
  "manufacturing",
  "factory",
  "production",
  "logistics",
  "shipping",
  "transportation",
  "construction",
  "building",
  "architecture",
  "real-estate",
  "property",
  "hospitality",
  "hotel",
  "restaurant",
  "food",
  "agriculture",
  "farming",
  "automotive",
  "dealership",
  "repair",
  "energy",
  "solar",
  "oil",
  "media",
  "publishing",
  "entertainment",
  "agency",
  "marketing",
  "consulting",
  "legal",
  "law",
  "non-profit",
  "charity",
  "government",
  "fitness",
  "gym",
  "salon",
  "spa",
  "cleaning",
  "maintenance",
  "plumbing",
  "electrical",
  "hvac",
  "landscaping",
  "security",
  "events",
  "wedding",
  "photography",
  "design",
  "art",
  "music",
  "gaming",
  "travel",
  "tourism",
  "aviation",
  "maritime",
  "telecom",
  "mining",
  "chemicals",
  "plastics",
  "textiles",
  "fashion",
  "apparel",
  "furniture",
  "electronics",
  "hardware",
  "sports",
  "recreation",
  "pets",
  "veterinary"
];

export function isValidSlug(slug: string): boolean {
  // Format: [role]-guide-to-[app]-for-[industry]
  const match = slug.match(/^([a-z0-9-]+)-guide-to-([a-z0-9-]+)-for-([a-z0-9-]+)$/);
  if (!match) return false;

  const [, role, app, industry] = match;

  return roles.includes(role) && apps.includes(app) && industries.includes(industry);
}

export function parseSlug(slug: string) {
  const match = slug.match(/^([a-z0-9-]+)-guide-to-([a-z0-9-]+)-for-([a-z0-9-]+)$/);
  if (!match) return null;

  const [, role, app, industry] = match;

  return { role, app, industry };
}

export const totalPermutations = roles.length * apps.length * industries.length;

export function getSlugByIndex(index: number): string {
  const industryIndex = index % industries.length;
  const appIndex = Math.floor(index / industries.length) % apps.length;
  const roleIndex = Math.floor(index / (industries.length * apps.length));

  const role = roles[roleIndex];
  const app = apps[appIndex];
  const industry = industries[industryIndex];

  return `${role}-guide-to-${app}-for-${industry}`;
}
