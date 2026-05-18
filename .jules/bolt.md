## 2024-05-15 - Replace getSummary findMany with database count
**Learning:** Avoid fetching large datasets via `findMany()` into memory when only summary lengths are needed, opting for `count()` with `where` filters to reduce payload size and memory allocation, especially in dashboard/summary endpoints.
**Action:** Use Prisma's native `count` with appropriate `where` clauses instead of loading full entities into memory for summary lengths.
