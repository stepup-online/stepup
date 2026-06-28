## YYYY-MM-DD - Replace in-memory aggregations with DB queries
**Learning:** Using Prisma's `findMany` followed by JS `.reduce()`, `.filter()`, and `.length` for metrics scales poorly and consumes excessive memory. It leads to N+1-like performance bottlenecks when the table grows large.
**Action:** Always utilize Prisma's `aggregate`, `groupBy`, and `count` functions to offload calculation work directly to the database layer for better performance and reduced memory footprint.
