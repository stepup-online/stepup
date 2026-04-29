## 2025-04-29 - Resolving N+1 queries in mapped helper functions
**Learning:** When a helper function like `buildPageMetrics` is mapped over an array and internally queries the database, it creates an N+1 issue.
**Action:** Add an optional cache pool argument to the helper function. Perform a bulk fetch before the map and pass the cache pool to eliminate redundant queries without breaking single-item callers.
