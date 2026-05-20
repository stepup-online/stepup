## 2026-05-20 - Replaced findMany with count
**Learning:** Using findMany and .length is inefficient for large datasets as it loads entities into memory. Database counts should be used.
**Action:** Always prefer prisma.model.count with where clauses.
