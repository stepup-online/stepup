## 2024-06-04 - Initial Setup
**Learning:** Initializing bolt.md for performance optimization journal.
**Action:** Proceed with identifying performance optimizations.
## 2024-06-04 - Optimize React useMemo sequential find lookups inside loops
**Learning:** Nested loops where the inner operation is an array `.find()` create O(N^2) time complexity. Pre-calculating a map mapping IDs to array items creates an O(1) loop up.
**Action:** Always extract nested lookups over a static list within a React `useMemo` block into a JavaScript `Map` initialized before the loop to reduce frontend overhead.
