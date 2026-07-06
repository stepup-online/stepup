## YYYY-MM-DD - Push aggregations to database
**Learning:** Using `findMany` to fetch entire collections just to calculate totals or count filtered items in-memory causes significant memory overhead and O(N) performance bottlenecks, especially for large datasets.
**Action:** Always push counting and aggregation operations to the database using Prisma's `count` and `aggregate` methods.
