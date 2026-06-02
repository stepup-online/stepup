## 2024-06-03 - [Init]
**Learning:** Initializing bolt journal.
**Action:** Always document learnings.
## 2024-06-03 - [Memoize render array lookups]
**Learning:** React components often perform repeated inline O(N) `Array.prototype.find()` calls inside the JSX render phase, causing unnecessary performance bottlenecks.
**Action:** Extract repeated array lookups from the render block to the top level using `useMemo` to achieve O(1) evaluation during rerenders.
