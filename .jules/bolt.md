## YYYY-MM-DD - [Optimize getSummary Memory Usage]
**Learning:** Avoid fetching full records into application memory just to calculate sums or counts in Next.js App Router projects, as this leads to unnecessary memory bloat and performance degradation, especially with large datasets.
**Action:** Always use Prisma's `count()` and `aggregate()` with appropriate `where` filters to offload these aggregations directly to the database instead of using `findMany()` followed by array operations like `.reduce()` or `.filter()`.
