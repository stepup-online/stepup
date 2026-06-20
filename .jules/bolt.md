## YYYY-MM-DD - [Optimize N+1/In-Memory Aggregations]
**Learning:** Found an anti-pattern across multiple services where `findMany()` fetches all rows just to calculate `.length` or `.reduce()` for totals in memory (O(N) memory & CPU), causing severe bottlenecks on large data sets.
**Action:** Always use database-native aggregations like `prisma.aggregate({ _sum: {...} })` and `prisma.count()` with `Promise.all` instead of fetching full records into application memory.
