## 2025-03-08 - Optimize getSummary memory usage in Restaurant Module
**Learning:** The `getSummary` method in the Fastify backend previously used `prisma.model.findMany()` to fetch all records into memory just to calculate lengths and filter counts. This caused significant memory overhead for large datasets and unnecessary database payload size.
**Action:** Always replace in-memory `.length` calculations and `.filter()` counts on `findMany()` results with Prisma's native `.count()` aggregations to execute the aggregations directly in the database.
