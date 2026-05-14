## 2026-05-14 - Optimize tables getSummary by using Prisma _count
**Learning:** Loading entire relations into memory via findMany({ include }) just to calculate lengths (.length) is an anti-pattern that can cause severe memory bloat (OOM risks) as the database grows.
**Action:** Replaced in-memory array lengths with Prisma's native select: { _count } aggregation which offloads counting to the database, significantly reducing the memory footprint of the getSummary API call.
