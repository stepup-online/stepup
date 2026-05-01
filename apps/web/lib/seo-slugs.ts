import { appRegistry } from "@stepup/app-registry";

const SEOTopics = ["tutorial", "guide", "review", "pricing", "alternatives", "vs-competitors", "integration", "setup", "features", "benefits", "best-practices", "case-study", "templates", "dashboard", "api"];
const SEOIndustries = ["healthcare", "finance", "retail", "education", "manufacturing", "real-estate", "technology", "startup", "enterprise", "small-business", "agency", "non-profit", "government", "legal", "hospitality", "automotive", "construction", "logistics", "ecommerce", "saas"];
const SEORoles = ["ceo", "cto", "developer", "designer", "marketer", "sales", "hr", "finance-manager", "ops", "product-manager", "founder", "consultant"];

let cachedSlugs: string[] | null = null;
let cachedSlugsSet: Set<string> | null = null;

export function generateAllSlugs(): string[] {
  if (cachedSlugs) return cachedSlugs;

  const slugs: string[] = [];

  // Format: [app]-[topic]-for-[industry] (78 * 15 * 20 = 23,400)
  for (const app of appRegistry) {
    for (const topic of SEOTopics) {
      for (const industry of SEOIndustries) {
        slugs.push(`${app.slug}-${topic}-for-${industry}`);
      }
    }
  }

  // Format: [app]-[topic]-for-[role] (78 * 15 * 12 = 14,040)
  for (const app of appRegistry) {
    for (const topic of SEOTopics) {
      for (const role of SEORoles) {
        slugs.push(`${app.slug}-${topic}-for-${role}`);
      }
    }
  }

  // Format: [app]-in-[industry]-for-[role] (78 * 20 * 12 = 18,720)
  for (const app of appRegistry) {
    for (const industry of SEOIndustries) {
      for (const role of SEORoles) {
        slugs.push(`${app.slug}-in-${industry}-for-${role}`);
      }
    }
  }

  // Format: how-to-use-[app]-for-[industry] (78 * 20 = 1560)
  for (const app of appRegistry) {
    for (const industry of SEOIndustries) {
      slugs.push(`how-to-use-${app.slug}-for-${industry}`);
    }
  }

  // Format: [app]-guide-for-[industry]-[role] (78 * 20 * 12 = 18,720)
  for (const app of appRegistry) {
    for (const industry of SEOIndustries) {
      for (const role of SEORoles) {
        slugs.push(`${app.slug}-guide-for-${industry}-${role}`);
      }
    }
  }

  // Format: [app]-[topic]-in-[industry]-for-[role]
  // Instead of doing all, let's just do a subset to reach 100k
  for (let i = 0; i < 5; i++) {
    const topic = SEOTopics[i];
    for (const app of appRegistry) {
        for (const industry of SEOIndustries) {
            for (const role of SEORoles) {
                slugs.push(`${app.slug}-${topic}-in-${industry}-for-${role}`); // 5 * 78 * 20 * 12 = 93,600
            }
        }
    }
  }

  cachedSlugs = slugs;
  cachedSlugsSet = new Set(slugs);
  return slugs;
}

export function isValidSlug(slug: string): boolean {
    if (!cachedSlugsSet) {
        generateAllSlugs();
    }
    return cachedSlugsSet!.has(slug);
}
