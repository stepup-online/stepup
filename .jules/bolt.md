## 2025-05-24 - Optimizing Prisma count queries over loading entities
**Learning:** The previous implementation loaded the entire lists of users/appointments into memory via `findMany()` only to calculate `.length` or filter over them. For large lists, this caused a huge memory bloat and slowed down requests unnecessarily.
**Action:** When calculating array lengths on Prisma queries, use Prisma's native `count` aggregations instead.
