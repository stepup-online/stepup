## 2026-06-02 - Fix N+1 DB Queries in Checkout Service list endpoints
**Learning:** Using `Promise.all(pages.map(page => buildPageMetrics(page)))` causes an N+1 database query problem because `buildPageMetrics` calls `db.checkoutReceipt.findMany` for each page.
**Action:** Replace map loops with a single Prisma `groupBy` query or `findMany({ where: { in } })` and a lookup map to resolve dependencies in O(1) time.
