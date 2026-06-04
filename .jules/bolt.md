## 2024-06-04 - Optimize batch database updates inside loops
**Learning:** Sequential `.update()` database calls inside loops on bounded result sets cause N+1 database queries, introducing artificial latency and consuming excess connections in a serverless setup.
**Action:** Extract IDs out of the loop and perform a single batched `.updateMany({ where: { id: { in: ids } }, data: { ... } })` operation outside the loop to achieve O(1) database interactions.
