## 2024-05-24 - Prisma Aggregation for Calculations
**Learning:** To optimize performance and avoid fetching full records into application memory just to calculate a sum using `reduce()`, use Prisma's `aggregate({ _sum: { ... } })` to offload these aggregations directly to the database.
**Action:** Always prefer database-level aggregation functions (`count`, `aggregate`) over fetching full lists of entities with `findMany` when only summary statistics are needed.
