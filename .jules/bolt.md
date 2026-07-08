## YYYY-MM-DD - [Fix N+1 query with Prisma groupBy]
**Learning:** Using `findMany` inside a `Promise.all` mapping causes an N+1 query bottleneck. Fetching all child records into memory for grouping risks O(N) memory bottlenecks on large datasets.
**Action:** Push data reduction to the database using Prisma's `groupBy` feature (grouping by necessary conditional fields like status and billable) combined with `_count` and `_sum`, then aggregate these reduced statistics in memory to achieve O(1) query performance safely.
