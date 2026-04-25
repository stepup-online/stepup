## 2024-06-25 - Batching sequential Prisma upserts
**Learning:** Sequential Prisma `.upsert()` calls inside loops cause N+1 query problems, significantly slowing down operations like syncing lists or updating metadata.
**Action:** Always refactor sequential `upserts` inside loops by pushing them to an array (typed as `any[]` if needed to satisfy Prisma's complex tuple types) and executing them concurrently using `db.$transaction(upsertArray)` to batch queries and improve throughput.
