## YYYY-MM-DD - [Fix N+1 query in listing]
**Learning:** In list methods, using `Promise.all` calling another function that runs `findMany` inside a map leads to N+1 queries. It severely reduces performance when iterating over many records, especially timesheet periods which contain many entries.
**Action:** Push data aggregations directly to the database using Prisma's `groupBy` feature and then map the aggregations in memory using a hash map for fast O(1) lookups to avoid sequential DB trips.
