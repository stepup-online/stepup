## 2024-05-19 - N+1 Query in `buildPageMetrics`
**Learning:** Found N+1 queries in `checkout.service.ts` where `getCollectedAmount` calls `db.checkoutReceipt.findMany` for every checkout page inside `.map(async)`.
**Action:** Replace looped `db.checkoutReceipt.findMany` with Prisma `groupBy` to aggregate receipt amounts by `checkoutPageId` in memory, computing metrics locally and dramatically accelerating list retrieval.
