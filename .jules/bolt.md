## 2023-11-09 - [N+1 query in array mapping]
**Learning:** Found N+1 queries when calling Prisma multiple times inside `Promise.all(pages.map(buildPageMetrics))`. This maps the database to retrieve collected amount for every page sequentially or via Promise.all.
**Action:** Always fetch the related entities in batches or avoid `db.model.findMany` in an array mapping!
