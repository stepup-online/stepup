## 2024-05-04 - N+1 Memory Profiling
**Learning:** Found multiple instances where Prisma `findMany()` fetches entire tables into memory just to count rows based on status or calculate lengths.
**Action:** Replace `findMany()` with `count({ where: ... })` or grouped queries for aggregations to significantly reduce database load and node memory pressure.
