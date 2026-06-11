
## 2024-06-11 - Prisma `findMany` vs `count` in Summary Endpoints
**Learning:** Found an endpoint that fetched full records into memory (three entire tables: doctors, patients, and appointments) simply to count them and do basic local `.filter()`. This is an N+1 memory equivalent and an absolute performance killer for scaling.
**Action:** Always verify if full records are strictly needed. Use Prisma's `count()` (or `groupBy()`) offloading these filters to the database.
