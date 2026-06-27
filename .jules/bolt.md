## YYYY-MM-DD - [Offload Memory Aggregations to DB]
**Learning:** Backend queries frequently use `findMany` followed by JavaScript array methods (`.filter`, `.reduce`, `.length`) to calculate aggregates, fetching unnecessary full records into application memory.
**Action:** Always offload aggregations to the database layer using Prisma's `.count()`, `.aggregate()`, or `.groupBy()` to avoid O(N) memory growth and hidden performance bottlenecks.
