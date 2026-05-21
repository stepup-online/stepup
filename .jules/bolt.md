## 2026-05-21 - Prevent Memory Bloat with Native Database Aggregation
**Learning:** Loading entire records into memory via `findMany({ include: ... })` just to compute array lengths causes severe memory usage and N+1 performance issues on large datasets.
**Action:** Use Prisma's native `.count()` and `_count` aggregations directly on models to retrieve exact counts instead of fetching and flattening full relationship data.
