## 2024-05-03 - [Optimize Salon getSummary with Native Count]
**Learning:** Found a typical pattern where `findMany()` fetches entire large collections into memory just to determine list lengths (N+1 memory bottleneck pattern). By converting length/filtering computations to Prisma's native `count()` queries, memory footprint and database payload sizes are significantly reduced.
**Action:** Always scan for `getSummary` methods calling `findMany()` simply to resolve lengths or filtered lengths, replacing them with `.count()` aggregation arrays.
