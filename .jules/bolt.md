## 2024-05-25 - Prevent N+1 queries in metrics calculation
**Learning:** Calling `findMany` repeatedly inside `.map()` arrays leads to N+1 database queries. `buildPageMetrics` fetches checkout receipts for each page individually in `getCollectedAmount`.
**Action:** Pre-fetch receipts using an `in` clause or Prisma's aggregation functions, or pass in already fetched metrics to avoid calling `getCollectedAmount` repeatedly. Wait, an even better option: rewrite `buildPageMetrics` to compute metrics if `receipts` are passed via relation or fetch receipts in batch. Prisma provides aggregations which can be loaded if we map the results of an aggregation grouped by ID. Or simpler: just use `.aggregate` or `groupBy`.
## 2024-05-25 - Prevent N+1 queries in metrics calculation
**Learning:** Calling `findMany` repeatedly inside `.map()` loops leads to N+1 database queries. `buildPageMetrics` fetched checkout receipts for each page individually.
**Action:** Used Prisma to batch-fetch records by ID across an array of items, mapping them in memory.
