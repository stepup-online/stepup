## YYYY-MM-DD - [Use database aggregation instead of application-side sum]
**Learning:** Fetching records using findMany just to compute a sum via .reduce() is inefficient, wastes memory, and slows down calculations.
**Action:** Always use Prisma's aggregate({ _sum: { field: true } }) to push calculation work to the database engine instead of bringing it into application memory.
