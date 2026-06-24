## YYYY-MM-DD - Offload aggregations to database
**Learning:** Using `findMany` to fetch entire result sets into application memory just to calculate counts or perform basic filtering (`.filter().length`) is a significant performance anti-pattern. This scales poorly and increases latency.
**Action:** Use Prisma's `count` with appropriate `where` filters (e.g., `expiryDate: { lte: expiryThreshold }`) and run them concurrently with `Promise.all` to offload aggregations to the database, drastically reducing memory footprint and network transfer overhead.
