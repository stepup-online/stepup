## 2026-07-02 - Bolt Optimization: Database Aggregations
**Learning:** Found an O(N) bottleneck in `tables.service.ts getSummary` where all tables, fields, and rows were fetched into memory simply to count them and find the largest table.
**Action:** Replace in-memory mapping, reducing, and sorting of large datasets with database-level queries (`count`, `findFirst` with `_count` ordering) using Prisma.
