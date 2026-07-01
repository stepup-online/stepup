## YYYY-MM-DD - Optimize dashboard summaries using .count()
**Learning:** Fetching all rows via `findMany` into memory to just count occurrences (e.g. `events.filter().length`) creates an O(N) memory and compute bottleneck on the Node.js process, which becomes severe for tenants with large datasets.
**Action:** Always prefer parallel DB-level `count` queries using `Promise.all` over in-memory array filtering when generating dashboard summary metrics.
