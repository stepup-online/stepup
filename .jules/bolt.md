## 2026-07-07 - Optimize Array Iterations in Event Service
**Learning:** Multiple array traversals (filter/reduce) over the same dataset degrade performance by a factor of ~10 for large datasets compared to a single combined loop.
**Action:** Always combine array calculations into a single iteration when possible, especially for unbounded datasets like event registrations.
