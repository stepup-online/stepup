## 2024-05-18 - Avoid loading large collections into memory just to get the length
**Learning:** Avoid loading large collections into memory using `findMany()` just to call `.length`. Use native `count()` with a where clause.
**Action:** Use `.count()` instead of `.findMany().length` where applicable to avoid memory bloat and improve query performance.

## 2026-05-24 - Avoid N+1 queries in maps
**Learning:** Calling database-querying helpers inside Array.map and Promise.all leads to severe N+1 query problems that degrade performance as data grows.
**Action:** Batch fetch related entities for all items in a list using an 'in' query, then compute metrics in-memory instead of using per-item helpers.
