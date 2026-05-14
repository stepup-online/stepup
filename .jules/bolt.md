## 2024-05-14 - Prisma findMany Length Memory Bloat Optimization

**Learning:** Replaced in-memory `.length` calculations using `findMany` with native Prisma `count` queries in the API layer. This prevents fetching hundreds of database objects over the network and serializing them into Node.js memory simply to determine the list size, which is an extremely common but severe anti-pattern for performance and heap size limitations. In addition, when computing summary statuses directly from the database instead of iterating with `filter`, query time improves significantly.

**Action:** Whenever generating summary counts or calculating lengths in aggregate metrics within `getSummary` or `getDashboardSummary` methods, always prefer Prisma's `.count` with appropriate `where` filters instead of pulling all rows into memory via `findMany`.
