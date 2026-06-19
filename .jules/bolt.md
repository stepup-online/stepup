## YYYY-MM-DD - [Replaced findMany with count for Summary Aggregations]
**Learning:** Found a performance bottleneck where `getSummary` endpoints were using `.findMany()` to fetch entire tables (services, clients, appointments) into backend memory just to count `.length` or filter them in JavaScript. This can cause OOM crashes or slow API responses as the tenant's data grows.
**Action:** Use Prisma's native `count()` with `where` filters (e.g., `status: { in: [...] }`) to offload the aggregation directly to the database layer instead of loading full entities into memory.
