export const industries = ["accounting", "manufacturing"];
export const roles = ["ceo", "cfo"];
export const topics = ["erp", "crm"];
export const modifiers = ["guide", "best-practices"];

export function getBlogSlugsChunk(skip: number, take: number): string[] {
  const total = industries.length * roles.length * topics.length * modifiers.length;
  const slugs = [];
  for (let i = skip; i < skip + take && i < total; i++) {
    const modIdx = i % modifiers.length;
    let temp = Math.floor(i / modifiers.length);
    const topIdx = temp % topics.length;
    temp = Math.floor(temp / topics.length);
    const rolIdx = temp % roles.length;
    const indIdx = Math.floor(temp / roles.length);

    slugs.push(`the-ultimate-${topics[topIdx]}-${modifiers[modIdx]}-for-${roles[rolIdx]}-in-${industries[indIdx]}`);
  }
  return slugs;
}

console.log(getBlogSlugsChunk(0, 16));
