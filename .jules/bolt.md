## 2024-05-26 - N+1 Query in Checkout Page Metrics
**Learning:** `Promise.all` with `.map` mapping each item to a separate database query creates a hidden N+1 bottleneck, especially noticeable when rendering large lists like checkout pages.
**Action:** Replace `Promise.all` + map per item queries with a single batch fetch using Prisma's `groupBy` or `findMany` with `in: ids` for related entities, then compute the derived metrics in memory.
