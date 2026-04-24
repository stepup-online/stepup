## 2024-04-24 - Batching Database Upserts inside Nested Loops
**Learning:** Found N+1 operations triggered by awaiting `db.model.upsert()` calls directly inside loops such as `syncAudience` and `launchCampaign` mappings. Although Prisma lacks an explicit `upsertMany` function natively, it exposes mapping operations to arrays and executing them with `await db.$transaction()`.
**Action:** Replace single inline asynchronous `upsert` calls mapped over arrays with a batched mapping returning an array of operations resolved transactionally via `db.$transaction()`.
