## 2024-05-10 - Prisma relation aggregation over fetching
**Learning:** In the Prisma API, calculating the `.length` of deeply nested relations (e.g., `include: { rows: true }`) fetches the entire relational entity set into Node.js memory just for the count. This creates a severe N+1 memory bottleneck when row counts are high.
**Action:** When calculating relation counts for summaries, use Prisma's native `select: { _count: { select: { relation: true } } }` syntax to perform the aggregation in SQL instead of mapping/reducing in-memory.
