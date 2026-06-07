## 2024-05-24 - Optimize O(N^2) Array Lookups in JSX Render Loops
**Learning:** Avoid redundant inline `Array.prototype.find()` calls inside JSX rendering loops or nested inside `map()` within `useMemo()`, as they trigger repeated O(N) scans.
**Action:** Pre-calculate the result using a `Map` (e.g., `new Map(items.map(item => [item.id, item]))`) before the loop to achieve O(1) lookups inside the loop.
