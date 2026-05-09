## 2024-05-24 - Optimize memory footprint for summary endpoints
**Learning:** Many API summary endpoints use `findMany` to fetch entire result sets into memory just to calculate lengths. This can cause severe memory bloat and database overhead.
**Action:** Always prefer native database aggregations using Prisma's `.count()` when calculating list sizes or filtered counts instead of using array `.length` or `.filter` in memory.
