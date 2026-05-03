const keywords = [
  "accounting", "invoicing", "gst", "tax", "finance", "business", "payroll", "compliance", "startup", "enterprise",
  "bookkeeping", "billing", "expenses", "revenue", "profit", "audit", "ledger", "receipts", "taxes", "vat"
];
const actions = [
  "guide", "tutorial", "software", "tools", "tips", "practices", "formats", "templates", "examples", "services",
  "app", "platform", "system", "solutions", "management", "calculator", "generator", "tracker", "planner", "strategy"
];
const locations = [
  "india", "usa", "uk", "canada", "australia", "global", "online", "remote", "local", "international",
  "europe", "asia", "africa", "america", "worldwide", "delhi", "mumbai", "london", "ny", "sydney"
];
const years = [
  "2020", "2021", "2022", "2023", "2024", "2025", "2026", "2027", "2028", "2029",
  "2030", "2031", "2032", "2033", "2034", "2035", "2036", "2037", "2038", "2039"
];

export function getAllSlugs(): string[] {
  const slugs: string[] = [];
  for (const k of keywords) {
    for (const a of actions) {
      for (const l of locations) {
        for (const y of years) {
          slugs.push(`${k}-${a}-${l}-${y}`);
        }
      }
    }
  }
  return slugs;
}

export function isValidSlug(slug: string): boolean {
  const parts = slug.split('-');
  if (parts.length === 4) {
    return keywords.includes(parts[0]) &&
           actions.includes(parts[1]) &&
           locations.includes(parts[2]) &&
           years.includes(parts[3]);
  }
  return false;
}

export function parseSlug(slug: string) {
  const parts = slug.split('-');
  return {
    keyword: parts[0] || "",
    action: parts[1] || "",
    location: parts[2] || "",
    year: parts[3] || ""
  };
}
