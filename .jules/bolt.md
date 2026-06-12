## 2024-05-24 - Optimize Checkout Receipt Aggregation
**Learning:** Using Prisma aggregate for sums is much faster than loading all records into memory and reducing them.
**Action:** Always prefer `_sum` with `.aggregate()` instead of `findMany().reduce()` when fetching numbers for calculations.
