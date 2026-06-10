## 2024-03-24 - N+1 Checkout Receipts
**Learning:** Promise.all with individual `.findMany()` queries per-page causes a massive N+1 bottleneck when computing collection amounts for multiple checkout pages simultaneously.
**Action:** Use Prisma's `groupBy` over the list of parent IDs to fetch aggregate counts in a single query, then match them using a `Map` lookup for O(1) performance in metrics computation.
