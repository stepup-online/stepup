## 2024-05-10 - Optimizing Prisma lengths into native database queries
**Learning:** Loading all records into memory using `findMany` just to check `.length` of arrays or filter criteria is highly inefficient in large data structures and causes memory bottleneck. Use `count()` with a where clause to avoid N+1 and minimize memory use.
**Action:** Always prefer `prisma.model.count({ where: ... })` over `.length` on `findMany()` results.
