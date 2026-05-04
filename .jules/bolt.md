## 2026-05-04 - Use count instead of findMany for summary stats
**Learning:** In getSummary methods, fetching all records with findMany just to compute their length can cause memory bloating and unnecessary network payload.
**Action:** Use Prisma's native count API to perform counting at the database level instead.
