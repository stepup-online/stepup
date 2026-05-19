## 2024-05-19 - Replacing in-memory count logic with Prisma `.count()`
**Learning:** Found an anti-pattern in `getSummary` methods where `findMany()` fetches entire tables to calculate aggregates like `.length` and `.filter().length`.
**Action:** Replace `findMany()` with `Prisma.model.count({ where: ... })` wrapped in `Promise.all` to fetch aggregated counts natively from the database, reducing memory overhead significantly.
