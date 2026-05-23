## 2026-05-23 - Memory Bloat with findMany
**Learning:** Several services were loading entire collections into memory via `findMany` just to calculate lengths and filter them, creating OOM risks.
**Action:** Use `prisma.model.count()` with appropriate `where` clauses to prevent database to Node memory transfers.
