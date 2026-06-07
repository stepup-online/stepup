## 2024-06-07 - O(N^2) Array Lookup Bottleneck in loops
**Learning:** Found sequential `.find()` calls inside `.map()` loops which results in O(N^2) time complexity. Using a Map or Set to pre-calculate an index beforehand reduces the lookup time to O(1) inside the loop, optimizing performance significantly, especially for larger arrays.
**Action:** When mapping over an array and performing lookups in another array, pre-calculate an index mapping using `new Map()` or `Set` outside the loop, and use it for O(1) lookups inside the loop to avoid the O(N^2) lookup bottleneck.

## 2024-06-07 - Optimization Rejection - Context matters
**Learning:** O(N^2) lookups don't always warrant an optimization if the array is severely bounded (e.g., `take: 20` database queries) because the performance impact is unmeasurable. Furthermore, replacing an `.find()` which stops at the first match with a pre-computed map that overwrites duplicate keys causes a functional regression (returns the last match instead). Finally, breaking type inference to support a micro-optimization sacrifices code readability, violating Bolt's constraints.
**Action:** Do not attempt to optimize bounded O(N^2) array iterations if the array size is negligible. Always verify that replacing `.find()` with a Map preserves the functional logic (first vs last) when duplicate keys may exist. Prioritize code readability.
