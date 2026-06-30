## 2025-02-28 - Replace in-memory array aggregations with DB counts in meet getSummary
**Learning:** In Prisma, using `findMany` just to perform array `.length` calculations or `.filter().length` creates severe memory bloat and N+1 query problems (especially with nested `include` blocks). This becomes a severe bottleneck for reporting and summary endpoints as the database grows.
**Action:** Use Prisma's native `.count({ where })` and parallelize them via `Promise.all` to offload aggregation to the database instead of loading full records into application memory.
