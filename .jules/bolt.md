## 2024-03-08 - Optimized Restaurant getSummary by using Prisma count

**Learning:** In Fastify API, fetching all rows into memory via `findMany` just to calculate lengths causes huge payload size and memory spikes.
**Action:** Replace `findMany().length` with Prisma's native `count()` which executes in the database directly.
