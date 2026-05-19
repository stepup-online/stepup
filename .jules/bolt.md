## 2024-05-19 - Prevent memory bloat and improve query performance for Dashboard Summaries
**Learning:** Avoid loading entire entity lists into memory via `prisma.model.findMany()` just to calculate lengths or filter counts in application logic. This causes severe memory bloat and slower DB response times as hundreds of rows are fetched unnecessarily.
**Action:** Use native database counting via `prisma.model.count()` with precise `where` clauses instead, significantly reducing memory footprint and speeding up execution time.
