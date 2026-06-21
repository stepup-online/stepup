## YYYY-MM-DD - Optimize large dataset aggregations
**Learning:** Using `findMany()` to fetch all records into application memory just to calculate a sum or count them is a major performance bottleneck for large datasets and can cause OOM errors.
**Action:** Always use Prisma's `count()`, `aggregate()`, or `groupBy()` with appropriate `where` filters to offload these calculations directly to the database instead.
