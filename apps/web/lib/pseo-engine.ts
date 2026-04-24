export const industries = [
  "accounting", "advertising", "agriculture", "architecture", "automotive", "banking",
  "biotechnology", "chemicals", "construction", "consulting", "education", "electronics",
  "energy", "engineering", "entertainment", "environmental", "finance", "food-beverage",
  "government", "healthcare", "hospitality", "insurance", "legal", "manufacturing",
  "media", "mining", "non-profit", "pharmaceuticals", "real-estate", "retail",
  "software", "telecommunications", "transportation", "travel", "utilities", "veterinary",
  "wholesale", "ecommerce", "logistics", "supply-chain", "event-planning", "fitness",
  "beauty", "fashion", "photography", "videography", "music", "art", "gaming"
];

export const roles = [
  "ceo", "cfo", "coo", "cto", "cmo", "founder", "owner", "president", "director",
  "manager", "supervisor", "lead", "coordinator", "specialist", "analyst", "associate",
  "consultant", "freelancer", "contractor", "entrepreneur", "small-business-owner",
  "accountant", "bookkeeper", "auditor", "tax-professional", "financial-advisor",
  "hr-manager", "recruiter", "sales-manager", "account-executive", "marketing-manager",
  "social-media-manager", "content-creator", "developer", "engineer", "designer",
  "product-manager", "project-manager", "operations-manager", "customer-success-manager"
];

export const features = [
  "invoicing", "billing", "inventory-management", "crm", "erp", "accounting", "payroll",
  "hr-management", "expense-tracking", "time-tracking", "project-management",
  "task-management", "document-management", "contract-management", "proposal-software",
  "quoting-software", "payment-processing", "cash-flow-management", "financial-reporting",
  "tax-preparation", "audit-management", "compliance-management", "risk-management",
  "supply-chain-management", "procurement", "vendor-management", "asset-management"
];

export const regions = [
  "india", "usa", "uk", "canada", "australia", "germany", "france", "japan", "singapore",
  "dubai", "global", "europe", "asia", "north-america", "south-america", "africa"
];

export const topics = [
  "how-to-start", "best-practices", "software-comparison", "guide", "tutorial",
  "tips-and-tricks", "case-study", "industry-trends", "future-of", "automation"
];

export const competitors = [
  "tally", "zoho", "quickbooks", "xero", "freshbooks", "wave", "sage", "netsuite",
  "sap", "oracle", "microsoft-dynamics", "odoo", "erpnext", "marg", "busy"
];

export function generatePseoCombinations(limit: number = 100000, offset: number = 0): string[] {
  const slugs: string[] = [];
  let count = 0;

  // A deterministic way to generate combinations without running out of memory
  for (const feature of features) {
    for (const industry of industries) {
      for (const role of roles) {
        if (count >= offset + limit) return slugs;
        if (count >= offset) {
          slugs.push(`best-${feature}-software-for-${role}-in-${industry}`);
        }
        count++;
      }
    }
  }
  return slugs;
}

export function parsePseoSlug(slug: string) {
  // Try to parse basic structure
  // e.g. "best-invoicing-software-for-ceo-in-healthcare"
  const parts = slug.split('-for-');
  if (parts.length === 2) {
    const featurePart = parts[0].replace('best-', '').replace('-software', '');
    const remaining = parts[1].split('-in-');
    if (remaining.length === 2) {
      const rolePart = remaining[0];
      const industryPart = remaining[1];

      return {
        feature: featurePart,
        role: rolePart,
        industry: industryPart,
        isValid: true
      };
    }
  }

  return { isValid: false };
}
