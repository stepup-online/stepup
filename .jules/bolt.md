## 2025-04-27 - Remove 1+1 redundant database queries on repeated entity fetches

**Learning:** It's common to have a helper function (like `resolvePublicTenantId`) fetch a basic record by slug, only for the caller to immediately issue a second `findUnique` query against the same entity to grab additional fields (like `configJson` and `name`). This creates unnecessary redundant database roundtrips for every request to heavily trafficked public APIs.
**Action:** Consolidate required fields directly into the initial helper's `select` statement (or object reference where possible) to fetch everything in one pass, eliminating the redundant query and increasing throughput.
