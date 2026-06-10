## 2025-06-10 - Resolve N+1 query in checkout summary
**Learning:** In `checkout.service.ts`, an N+1 query was occurring where `getSummary` fetched all pages and receipts, but then `buildPageMetrics` still performed an additional database query for receipts per page inside the mapping loop.
**Action:** Pass pre-fetched entity collections down to nested metric build functions instead of querying the DB for each iteration in N+1 loops.
