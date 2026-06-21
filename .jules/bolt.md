## YYYY-MM-DD - [Replaced findMany with count to avoid fetching large arrays]
**Learning:** Found a performance bottleneck where `findMany()` was fetching all records just to run `.length` and `.filter()`. This leads to O(N) memory consumption and blocks the main thread with large arrays.
**Action:** Always prefer offloading aggregations natively to Prisma by using `count()` or `aggregate()` instead of fetching data into Node to calculate basic lengths or sums.
