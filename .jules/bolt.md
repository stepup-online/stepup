## 2024-05-04 - Optimize getSummary in Restaurant module using Prisma aggregation
**Learning:** Found an N+1-like bottleneck in `getSummary()` of `restaurant.service.ts` where `findMany()` fetches all records into memory just to calculate lengths and filtered counts. This consumes a huge amount of memory when there are many tables, menu items, or orders. This is a common performance anti-pattern.
**Action:** Replace `findMany()` with Prisma's native `.count()` aggregation to significantly reduce memory footprint and database payload size. Let the database do the counting.
