## 2024-05-18 - Pre-calculate Map for array lookups
**Learning:** In loops involving data transformations or filtering, using `.find()` inside the loop introduces O(N*M) complexity which can bottleneck API endpoints dealing with many records (like billing subscriptions).
**Action:** Convert the lookup array into a `Map` keyed by ID before iterating to achieve O(1) lookups inside the loop.
