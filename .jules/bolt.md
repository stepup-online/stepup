## 2025-03-05 - Prisma findMany vs count Memory Issue
**Learning:** Using `prisma.*.findMany()` to fetch full records into memory only to calculate lengths or filtered counts is a massive performance and memory bottleneck in Next.js/Fastify environments.
**Action:** Replace in-memory array filtering with Prisma native `count()` or `aggregate()` queries to drastically reduce database payload size and application memory overhead.
