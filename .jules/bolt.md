## YYYY-MM-DD - Avoid O(N) memory scaling for aggregate counts
**Learning:** Fetching an entire table using `findMany` solely to calculate `.length` or filter arrays in-memory creates severe memory and processing bottlenecks that scale O(N) with the dataset size.
**Action:** Always push aggregate calculations (like `.count()`) down to the database level, executing them concurrently using `Promise.all()` to achieve O(1) memory usage and significantly faster response times.
