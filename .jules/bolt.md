## YYYY-MM-DD - Optimize getSummary aggregation in books service
**Learning:** Using `findMany` to fetch all records into application memory just to compute counts and sums causes unnecessary memory consumption and slower performance for large datasets.
**Action:** Use Prisma's `groupBy` or `aggregate` with appropriate `where` filters to offload these aggregations directly to the database.
