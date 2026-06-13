## 2024-06-13 - Prisma Memory Bloat Anti-pattern
**Learning:** The codebase has a pattern of using `findMany()` followed by `.reduce()` to calculate sums. This fetches all records into application memory, which can cause severe memory bloat and performance degradation for large datasets.
**Action:** Always use Prisma's `aggregate()`, `count()`, or `groupBy()` API with appropriate `where` filters to offload these aggregations directly to the database.
