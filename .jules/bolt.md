## YYYY-MM-DD - [Offload aggregations to database engine]
**Learning:** Fetching full database records into application memory using `.findMany()` just to calculate a sum using `.reduce()` or a count using `.length` is a severe performance bottleneck, especially when called repeatedly within mapping functions.
**Action:** Use Prisma's `.aggregate()`, `.count()`, or `.groupBy()` functions to offload these aggregations directly to the database engine, reducing memory overhead and network payload.
