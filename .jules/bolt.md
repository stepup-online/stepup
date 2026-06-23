## YYYY-MM-DD - [Prisma findMany memory bottleneck]
**Learning:** Using Prisma's `findMany` to fetch all records into application memory simply to calculate counts using `.length` or `.filter().length` is a severe performance bottleneck and memory hog, especially as datasets grow.
**Action:** Always use Prisma's native `count`, `aggregate`, or `groupBy` functions with appropriate `where` filters to offload data aggregation to the database, ensuring only the minimal required result is transferred to the application.
