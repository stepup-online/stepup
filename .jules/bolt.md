## 2024-03-24 - Prisma findMany vs count
**Learning:** Using `prisma.model.findMany()` to fetch all records into memory just to calculate lengths or filtered counts is a significant performance bottleneck, leading to high memory footprint and large database payloads.
**Action:** Always optimize summary calculations by replacing `findMany` followed by `.length` or `.filter().length` with Prisma's native `count()`, `aggregate()`, or `groupBy()` queries.
