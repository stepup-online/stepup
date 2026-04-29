## 2025-04-29 - [O(1) Map Lookup Optimization]
**Learning:** O(N^2) complexity in nested loops can easily occur when looking up associated array items using `.find()` inside a loop over related arrays. This is particularly problematic with items fetched from Prisma that are represented as standard Arrays.
**Action:** Always map the initial result array into an in-memory Map structure before iterating the related set in a loop, allowing O(1) lookups via `map.get()`.
