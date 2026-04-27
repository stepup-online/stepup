
## 2026-04-27 - [Bulk Upserts with db.$transaction()]
**Learning:** Prisma's upsert operations inside loops create severe N+1 (or N*M+1) queries, making operations like campaign launches extremely slow. Unlike findMany, Prisma has no upsertMany.
**Action:** Replaced sequential await db.model.upsert(...) inside for-loops with an array of Prisma operations passed to db.$transaction() to dramatically reduce query round trips and improve performance.
