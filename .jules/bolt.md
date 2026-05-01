## 2024-05-24 - Array.map with inner DB queries creates N+1
**Learning:** Found an N+1 query problem in `checkout.service.ts` where `buildPageMetrics` was called inside `Promise.all(pages.map(...))`, triggering `getCollectedAmount` which queried the DB for each page individually.
**Action:** Consolidate related data into a cache map and pass it to the helper function instead of having the helper query the DB. Or rewrite it to accept a map of `checkoutPageId -> number`.
