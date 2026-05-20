## 2026-05-20 - Prevent Memory Bloat in Summary Endpoints
**Learning:** Loading full relational models into memory (e.g., via `include`) simply to calculate array lengths (like counting messages or blocks) causes massive memory usage on the backend, especially for endpoints fetching all records for a tenant.
**Action:** Use Prisma's native `_count` selection (e.g., `select: { _count: { select: { relationName: true } } }`) to fetch aggregated numbers directly from the database instead of loading full entities into memory.
