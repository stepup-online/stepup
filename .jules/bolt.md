## 2025-06-05 - Optimize nested arrays O(N^2) lookup in Billing Service
**Learning:** Found sequential `.find()` calls inside `.map()`, `.reduce()` and `for` loops which trigger repeated O(N) scans.
**Action:** Pre-calculate an index using a Map (e.g. `new Map(items.map(item => [item.id, item]))`) before the loop to achieve O(1) lookups inside the loop, optimizing O(N^2) array lookup bottlenecks.
