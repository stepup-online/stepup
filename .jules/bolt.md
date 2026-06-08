## 2026-06-08 - Parallelize Sequential Database Queries in Loops
**Learning:** Sequential await calls inside a `for...of` loop on database queries lead to an N+1 performance bottleneck that drastically increases overall processing time as the array size grows.
**Action:** Always replace sequential database loops with batched or chunked concurrent requests using `await Promise.all(items.map(...))` to optimize execution time while safeguarding the connection pool.
