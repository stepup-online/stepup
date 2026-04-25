## 2025-04-25 - Bulk Pre-fetch to solve N+1 on metrics loading
**Learning:** Found an N+1 query vulnerability when iterating and calling an asynchronous method `buildPageMetrics` inside a `.map` wrapped with `Promise.all`. The issue stems from the inner method executing a database query per loop iteration.
**Action:** Created `buildPageMetricsBatch`, which iterates over the inputs, collects relevant primary keys (like `page.id`), executes a single `findMany` using `{ in: ... }`, indexes the results to a `Map` and finally uses `Map.get(id)` for in-memory resolution of metrics data.
