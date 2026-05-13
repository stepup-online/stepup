## 2025-05-13 - Replace Memory-Inefficient Array Length Counting in DB Responses
**Learning:** Loading large nested relations in memory via Prisma's `include` purely to calculate `.length` scales poorly, uses excessive memory, and blocks the Node event loop. Prisma provides a `_count` option within the `select` clause that executes this aggregation at the database layer.
**Action:** Replace `include` with `select: { _count: { select: { relation: true } } }` and fetch simple aggregate numbers directly to improve performance and avoid Out of Memory (OOM) risks.
