const baseIndustries = [
  "accounting", "retail", "software", "healthcare", "education",
  "construction", "logistics", "manufacturing", "real-estate", "finance",
  "hospitality", "automotive", "agriculture", "entertainment", "media",
  "telecom", "energy", "pharma", "biotech", "insurance"
];
const subIndustries = [
  "startups", "enterprises", "smbs", "agencies", "freelancers",
  "contractors", "corporations", "non-profits", "firms", "franchises"
];

export const industries = baseIndustries.flatMap(b => subIndustries.map(s => `${b}-${s}`));

const baseRoles = [
  "ceo", "cfo", "cto", "manager", "director",
  "vp", "president", "founder", "owner", "partner",
  "administrator", "coordinator", "specialist", "analyst", "consultant"
];
const departments = [
  "sales", "marketing", "engineering", "hr", "finance",
  "operations", "legal", "product", "support", "it",
  "design", "data", "security", "research"
];

export const roles = baseRoles.flatMap(b => departments.map(d => `${d}-${b}`));

export const competitors = Array.from({ length: 200 }, (_, i) => `software-vendor-${i + 1}`);
export const topics = Array.from({ length: 200 }, (_, i) => `business-workflow-${i + 1}`);

export const allSolutions: string[] = [];
for (const ind of industries) {
  for (const role of roles) {
    allSolutions.push(`billing-software-for-${ind}-${role}`);
  }
}

export const allBlogs: string[] = [];
for (const comp of competitors) {
  for (const ind of industries) {
    allBlogs.push(`stepup-vs-${comp}-for-${ind}`);
  }
}

export const allTutorials: string[] = [];
for (const topic of topics) {
  for (const role of roles) {
    allTutorials.push(`how-to-do-${topic}-as-a-${role}`);
  }
}

export const allUrls: string[] = [
  ...allSolutions.map(slug => `/solutions/${slug}`),
  ...allBlogs.map(slug => `/blog/${slug}`),
  ...allTutorials.map(slug => `/tutorials/${slug}`)
];
