## 2026-06-11 - Resolve N+1 query in Checkout Collections
**Learning:** Performing database queries in mapped asynchronous functions (like Promise.all inside a .map array) creates N+1 performance bottlenecks.
**Action:** Use a batch query with Prisma 'in' operator and map the result to the initial collection using an initialized Record or Map to fix N+1.
