## 2024-05-08 - Prisma N+1 Memory Optimization in Tables API
**Learning:** Found an N+1 memory bottleneck in getSummary where Prisma included full nested relations (rows and fields) simply to compute lengths. This scaled linearly with table data volume.
**Action:** Use Prisma's native _count selection to fetch aggregated numbers from the database instead of loading full entities into memory.