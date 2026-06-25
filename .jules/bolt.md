## YYYY-MM-DD - Database Aggregation over Memory Iteration
**Learning:** Fetching full related objects in memory just to count array elements causes severe N+1 memory issues.
**Action:** Use database aggregations like `count()` or `_count` via `Promise.all` instead of `include: { relation: true }` and `Array.reduce`.
