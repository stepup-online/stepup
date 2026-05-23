## 2024-05-18 - Replacing findMany with count
**Learning:** Found an anti-pattern in `apps/api/src/modules/salon/salon.service.ts` where `findMany()` is used to load all entities into memory just to calculate their length and filter them, creating a major OOM risk and memory bloat.
**Action:** Instead of loading all records using `findMany`, use native `prisma.model.count()` with appropriate `where` clauses for summary calculations.
