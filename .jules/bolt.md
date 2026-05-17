## 2024-05-17 - Prevent OOM by replacing in-memory length calculations with DB aggregations
**Learning:** Loading entire relations into memory (like `workflow.runs`) just to calculate counts and statuses via `Array.prototype.filter().length` creates a severe OOM risk as databases grow.
**Action:** Always use Prisma's native `count` with `where` clauses, or `groupBy` with `_count`, instead of doing aggregated `.length` checks in Node.js memory.
