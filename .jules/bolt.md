## YYYY-MM-DD - [Optimize spend request aggregations]
**Learning:** Using `findMany()` combined with in-memory array manipulation like `.filter().reduce()` for calculations (sums, averages) on large datasets can cause O(N) operations and heavy memory allocations in the Node process.
**Action:** Use Prisma's `aggregate` and `groupBy` to offload aggregations directly to the database instead of using `findMany`. Use `findFirst` with `orderBy` for retrieving extrema like "largest request".
