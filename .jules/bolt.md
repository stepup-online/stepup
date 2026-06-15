## 2025-06-15 - Optimize getCollectedAmount to use DB aggregation
**Learning:** Fetching full rows with findMany into application memory to calculate sum using reduce can become a bottleneck when row count grows, causing high memory usage and parsing overhead.
**Action:** Use Prisma's aggregate({ _sum: { field: true } }) to push computational workload to the database layer and prevent excessive memory allocation.
