## 2024-06-14 - Use Prisma .count() instead of .findMany() for Summary Lengths
**Learning:** Found an anti-pattern across summary endpoints where massive lists of entities are fetched fully into memory using `.findMany()` just to retrieve array `.length` and run client-side `.filter()`. This is highly memory-inefficient and blocks execution loop.
**Action:** Always offload counting and filtering logic to Prisma database native queries via `.count()` with appropriate `where` conditions to optimize query performance and memory footprint.
