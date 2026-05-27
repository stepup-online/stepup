## 2026-05-27 - [Single-Pass Array Optimization]
**Learning:** Multiple array traversals (e.g., chaining `.filter()` or `.reduce()`) can cause noticeable performance degradation and unnecessary garbage collection overhead when computing multiple metrics on large collections.
**Action:** Replaced chained array methods with a single-pass `for...of` loop in `getWorkforceReport` to simultaneously accumulate counts and build maps, minimizing memory allocation and CPU cycles.
