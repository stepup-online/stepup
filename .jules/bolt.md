## 2024-05-15 - Count vs findMany + length
**Learning:** In Prisma, calling `findMany()` followed by `.length` loads all records into memory, which can cause significant memory bloat (OOM risks) and slow down execution, especially when we only need the count.
**Action:** Use native `prisma.model.count()` with appropriate `where` clauses instead to fetch aggregated numbers directly from the database.
