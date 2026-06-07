## 2024-06-07 - Resolve N+1 checkout receipt queries
**Learning:** `buildPageMetrics` caused an N+1 query loop across checkout list and queue endpoints, triggering individual queries to sum checkout receipts per page.
**Action:** Always batch related metrics resolution with an IN clause when serving collections, reducing O(N) database queries to O(1) for lists.
