## YYYY-MM-DD - [Optimizing getSummary in Clinic Service]
**Learning:** Fetching entire records with `findMany` to calculate sums and lengths causes massive database overhead and memory bloat, specifically for counting records.
**Action:** Use Prisma's `count` operation instead of `findMany().length` when calculating totals. This pushes aggregation to the database.
