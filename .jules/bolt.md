## 2026-04-24 - Optimize Campaign Delivery Upsert

**Learning:** `db.campaignDelivery.upsert` in nested loops inside `campaigns.service.ts` creates significant database overhead since we're making sequential network requests.

**Action:** Replace sequential `upsert` queries inside loops with `$transaction` mapping. Using distinct variable names (like `audienceUpserts` and `deliveryUpserts`) prevents potential collisions within the same file.
