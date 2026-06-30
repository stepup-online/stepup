## YYYY-MM-DD - [Optimize Prisma getSummary aggregation]
**Learning:** Using `findMany().length` to calculate record counts and summary statistics fetches full database records into application memory, creating significant memory overhead and slow response times at scale.
**Action:** Replace `findMany()` with `Promise.all` using Prisma's `count()` and `groupBy()` methods to offload summary calculations to the database engine.
