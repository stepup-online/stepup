## YYYY-MM-DD - Database Aggregation over Memory Mapping
**Learning:** Fetching full relational structures via `findMany` into memory to count rows (e.g., calculating summary `.length`) causes extreme memory spikes and slow queries as datasets grow.
**Action:** Always offload counting and simple aggregations to the database by using Prisma's `.count()` in a concurrent `Promise.all` instead of loading entire tables.
