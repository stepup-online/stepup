## 2026-06-24 - [Optimize Calendar Event Counting]
**Learning:** Using `findMany` to fetch large collections of calendar events just to compute lengths and perform array filtering loads entire datasets into application memory, leading to significant memory consumption and potential OOM errors as tenant data grows.
**Action:** Replace `findMany` followed by `.filter` and `.length` array operations with multiple concurrent `count` queries wrapped in `Promise.all` to offload aggregation to the database layer for better memory efficiency and response times.
