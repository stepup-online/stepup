## 2024-05-14 - Optimize in-memory array lengths with native database count queries
**Learning:** Avoid using `prisma.model.findMany()` just to calculate `.length` of the result set or to filter the list in memory. This leads to severe memory bloat and potential OOM errors for large datasets.
**Action:** Always use Prisma's native `prisma.model.count()` method with appropriate `where` clauses to fetch aggregated metrics directly from the database.
