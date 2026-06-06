## 2024-06-06 - Pre-calculate map for O(1) lookups
**Learning:** Sequential `.find()` operations inside loops `.reduce()`, `.map()`, or `for` loops on arrays like `plans.find(...)` lead to an O(N^2) time complexity.
**Action:** Replace `Array.prototype.find()` lookups with O(1) `Map` lookups, by pre-calculating a Map (e.g., `new Map(items.map(item => [item.id, item]))`) before the loop. This minimizes calculation time in frequent operations.
