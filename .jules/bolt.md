## YYYY-MM-DD - [Database Memory Bloat Avoidance]
**Learning:** In Prisma, calculating `.length` on nested relations loaded into memory using `include` (e.g., `room.sessions.length`) causes memory bloat and loads entire entities unnecessarily, resulting in slower queries and potential OOM errors for large datasets.
**Action:** Replace in-memory `.length` calculations with Prisma's native `_count` selection (e.g., `select: { _count: { select: { sessions: true } } }`) to fetch aggregated numbers directly from the database, significantly improving performance and reducing memory usage.
