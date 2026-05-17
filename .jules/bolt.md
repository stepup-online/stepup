## 2024-05-18 - Avoid in-memory aggregations for large datasets
**Learning:** Avoid loading large lists of entities into memory (e.g., using `findMany()`) just to calculate counts or filtered lengths. This causes significant performance and memory bottlenecks, especially as the number of records increases.
**Action:** Use Prisma's native `.count()` or `_count` aggregations instead of `.length` on in-memory arrays to offload the calculation to the database layer.
