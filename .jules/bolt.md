## YYYY-MM-DD - [Database Aggregation vs Application Memory]
**Learning:** Using `findMany` just to calculate lengths or perform client-side filtering (like `filter().length`) causes severe memory bloat and N+1 query implications by fetching full records into application memory when we only need counts.
**Action:** Always use Prisma's `count()` or `aggregate()` functions to offload these calculations directly to the database layer.
