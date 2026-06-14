## 2026-06-14 - Optimize Books Summary
**Learning:** In-memory array filtering and reducing on large datasets fetched via `findMany` causes unnecessary performance and memory bottlenecks, especially as the number of accounts grows.
**Action:** Use Prisma native database aggregations like `aggregate` and `groupBy` for basic statistical computations (sums, counts) instead of loading full row instances into Node memory.
