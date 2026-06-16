## YYYY-MM-DD - [Offload aggregations to database]
**Learning:** Fetching full database records into application memory just to calculate a sum, count them, or perform basic array operations (like `.filter()`) is a massive performance bottleneck, especially as tables grow.
**Action:** Use Prisma's `.count()`, `.aggregate()`, or `.groupBy()` with appropriate `where` filters to offload these aggregations directly to the database instead of using `findMany`.
