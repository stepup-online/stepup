## YYYY-MM-DD - [Database Aggregation over In-Memory Operations]
**Learning:** In `bank-recon.service.ts`, pulling all records into application memory with `.findMany()` just to perform basic array operations like `.length` and `.reduce()` is a severe performance bottleneck.
**Action:** Always offload these aggregations to the database using Prisma's `.count()`, `.groupBy()`, and `.aggregate()` methods to optimize performance and reduce memory overhead.
