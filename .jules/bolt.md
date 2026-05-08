## 2025-05-08 - Optimized Memory Usage in getSummary
**Learning:** Replaced `prisma.model.findMany()` with `prisma.model.count()` in `getSummary` methods across API services to prevent loading all records into memory just to calculate lengths. This significantly reduces memory footprint and database payload size.
**Action:** Use native aggregation functions like `count`, `aggregate`, or `groupBy` when only calculating summary statistics, instead of pulling full records into application memory.
