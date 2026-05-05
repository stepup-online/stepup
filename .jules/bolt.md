## 2024-05-05 - Prisma memory optimization in `getSummary` methods
**Learning:** Found that multiple modules load all records using `findMany` into memory just to count them or perform reduce operations. This will cause OOM issues and slow performance on big tenants.
**Action:** Replace `findMany` with `count`, `aggregate` and filtering via the database query (`where` clause) to reduce both latency and memory overhead.
