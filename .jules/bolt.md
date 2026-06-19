## 2026-06-19 - [Database Aggregation for Summary Counts]
**Learning:** Using `findMany().length` or `findMany().filter().length` fetches entire records into application memory just to count them. This is an inefficient anti-pattern that can cause high memory usage and poor performance as table size grows.
**Action:** Always use Prisma's `count()` method with appropriate `where` filters to offload aggregation to the database. This significantly reduces application memory footprint and speeds up execution.
