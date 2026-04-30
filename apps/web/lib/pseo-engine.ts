// apps/web/lib/pseo-engine.ts
// Centralized data for programmatic SEO

export const industries = [
  "retail", "manufacturing", "healthcare", "education", "construction",
  "logistics", "technology", "real-estate", "hospitality", "finance",
  "agriculture", "automotive", "energy", "telecommunications", "entertainment"
];

export const roles = [
  "founders", "freelancers", "agencies", "small-businesses", "enterprises",
  "accountants", "consultants", "contractors", "designers", "developers"
];

export const competitors = [
  "zoho", "freshbooks", "quickbooks", "xero", "wave", "khatabook",
  "tally", "clear", "marg", "busy"
];

export const featureKeywords = [
  "invoicing", "billing", "gst", "tax-compliance", "accounting",
  "inventory-management", "expense-tracking", "payment-processing"
];

export function generateCombinations(arrays: string[][]): string[] {
  if (arrays.length === 0) return [];
  if (arrays.length === 1) return arrays[0];

  const result: string[] = [];
  const firstArray = arrays[0];
  const restCombinations = generateCombinations(arrays.slice(1));

  for (const item of firstArray) {
    for (const restItem of restCombinations) {
      result.push(`${item}-${restItem}`);
    }
  }

  return result;
}

export function generateBlogSlugs(): string[] {
  const combinations = generateCombinations([
    ['guide', 'how-to', 'best-practices', 'tips-for'],
    featureKeywords,
    ['for'],
    industries
  ]);

  const additionalCombinations = generateCombinations([
    ['top', 'best'],
    featureKeywords,
    ['software-for'],
    roles
  ]);

  return [...combinations, ...additionalCombinations];
}

export function generateTutorialSlugs(): string[] {
  return generateCombinations([
    ['how-to-use', 'setup', 'configure', 'mastering'],
    featureKeywords,
    ['in-stepup']
  ]);
}

export function generateSolutionSlugs(): string[] {
  const competitorComparisons = generateCombinations([
    ['stepup-vs'],
    competitors,
    ['alternative', 'comparison']
  ]);

  const industrySolutions = generateCombinations([
    ['stepup-for'],
    industries,
    ['businesses', 'companies']
  ]);

  const roleSolutions = generateCombinations([
    ['stepup-for'],
    roles
  ]);

  return [...competitorComparisons, ...industrySolutions, ...roleSolutions];
}

export function parseSlug(slug: string, type: 'blog' | 'tutorial' | 'solution') {
  const words = slug.split('-');
  const title = words.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  return {
    title,
    description: `Comprehensive ${type} on ${title}. Discover how StepUp can help streamline your business operations.`,
  };
}
