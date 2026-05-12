## 2025-03-08 - Prisma findMany Length vs Count
**Learning:** Using `db.model.findMany()` followed by in-memory filtering and `.length` calculation is inefficient for aggregations as it pulls all records into memory, creating unnecessary overhead and a potential OOM risk for large datasets.
**Action:** Always use native database aggregation functions like `db.model.count({ where: ... })` (combined with `Promise.all` for concurrency) instead of in-memory `.length` computations.
