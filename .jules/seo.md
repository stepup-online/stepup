## 2024-05-31 - Refactoring Hardcoded Sitemaps
**Learning:** Hardcoding every single dynamic application route into a static `sitemap.ts` array is unmaintainable and results in massive, fragile sitemap files.
**Action:** When creating Next.js sitemaps, adhere to core static pathways or implement a dynamic generation function that queries the CMS/Database, rather than extracting and hardcoding over 80 existing workspace routes manually.
