## 2024-05-18 - Avoid loading large lists for summary metrics
**Learning:** Loading entire lists of entities into memory via `prisma.model.findMany()` just to calculate `.length` and perform array filters is a performance anti-pattern and memory risk, especially for summary dashboards that are hit frequently.
**Action:** Use native Prisma aggregations like `count()`, `aggregate()`, or `groupBy()` directly in the database instead. Provide a fallback and explicitly cast numeric values.
