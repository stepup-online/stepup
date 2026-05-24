## 2026-05-24 - Replace in-memory list aggregations with db.groupBy
**Learning:** Loading entire lists of entities (e.g. all accounts) into memory via `findMany` just to calculate sums or counts causes memory bloat and risk of OOM. Prisma's `groupBy` can perform these aggregations at the database level efficiently.
**Action:** Use database aggregations like `groupBy` or `aggregate` instead of array methods (`.filter().reduce()`) when calculating metrics on large entity sets.
