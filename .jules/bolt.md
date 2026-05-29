## 2025-05-29 - O(N) database queries in map function

**Learning:** When retrieving grouped lists of metrics or aggregated values per parent item, making a `.findMany` or `.count` database query for each item inside a loop or `.map()` causes a significant N+1 query performance bottleneck.

**Action:** Consolidate these database lookups by extracting all primary IDs, passing them to a single batch database query using `.groupBy()` with an `in:` filter, turning that result array into an associative map (dictionary/object), and accessing values off that map sequentially in-memory in the item map iteration instead.
