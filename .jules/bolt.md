## 2026-05-02 - Optimize getSummary performance with native DB counts
**Learning:** In the apps/api service modules, performance bottlenecks in getSummary() methods often occur when using prisma.model.findMany() to fetch all records into memory just to calculate lengths or filtered counts. This consumes excess memory and DB bandwidth.
**Action:** Optimize these by replacing them with Prisma's native count() or aggregate()/groupBy() queries to significantly reduce memory footprint and database payload size.
