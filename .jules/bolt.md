## 2026-05-20 - Use database counts instead of array lengths
**Learning:** In Prisma, loading entire tables using `.findMany()` just to check the array `.length` causes unnecessary memory bloat and database overhead.
**Action:** Use native database `.count()` queries with `where` clauses to aggregate totals directly in the database.
