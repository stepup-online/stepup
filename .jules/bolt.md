## YYYY-MM-DD - Optimize getHealthCheck memory usage
**Learning:** Prisma's `findMany` fetches all records into memory, which causes O(N) memory bottlenecks when used just for counting or finding unique values in large datasets.
**Action:** Push operations to the database using `count`, `distinct`, and aggregations to prevent O(N) memory consumption.
