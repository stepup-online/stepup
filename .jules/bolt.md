## 2024-05-01 - Optimizing N+1 query in `reports.service.ts`

**Learning:** Found N+1 query problem inside the scheduling loop of `sweepScheduledReportsForAllTenants` and `sweepScheduledReports` where `db.reportRun.findFirst` was called individually for every due report, potentially causing bottlenecks when generating many reports at once. Used `db.reportRun.findMany` with composite keys (`${tenantId}:${reportId}`) to fetch active runs efficiently instead of looping and calling `findFirst`.

**Action:** Refactor N+1 queries into single grouped query, storing active IDs in a Set using composite keys (`${tenantId}:${reportId}`) to avoid accidental cross-tenant ID collisions.
