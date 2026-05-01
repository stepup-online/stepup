## 2024-05-01 - N+1 Query Resolution in `checkout.service.ts`
**Learning:** `buildPageMetrics` was making individual DB queries per page to calculate `collectedAmount`, resulting in N+1 queries when mapping over an array of pages.
**Action:** Implemented a pattern using an optional `cache?: Map<string, number>` passed into the loop's helper. A new helper `buildCollectedAmountCache` bulk-fetches the sums grouped by ID before the loop, avoiding N+1. Used explicit `cache ? (cache.get(id) ?? 0) : await ...` check to handle cache misses properly and avoid fallback DB queries.
