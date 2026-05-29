## 2024-05-29 - N+1 Query in Checkout Metrics
**Learning:** `checkout.service.ts` heavily utilizes `await Promise.all(pages.map(async page => await buildPageMetrics(page)))`. `buildPageMetrics` performs a database query for each page (`getCollectedAmount`), creating a severe N+1 query problem, especially on list views (up to 100 queries).
**Action:** Replace `buildPageMetrics(page)` iteration in list views with a batched query. Fetch all receipts for the involved pages upfront and compute metrics in memory to resolve the N+1 issue.
