## 2024-05-17 - Optimize Summary Array Filtering
**Learning:** In Prisma APIs, calculating relation or status array lengths by calling `.findMany` and returning the whole list to memory before doing `.filter(fn).length` creates OOM vulnerabilities and significant database bottlenecks.
**Action:** Replaced in-memory lists with highly efficient aggregate metrics using native `db.model.count({ where: ... })` wrapped inside a `Promise.all`. Always use DB-level aggregations over application memory arrays.
