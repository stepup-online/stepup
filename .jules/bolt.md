## 2026-06-13 - [N+1 Query Issue in listPeriods]
**Learning:** Found an N+1 query issue in apps/api/src/modules/timesheets/timesheets.service.ts where `summarizePeriodEntries` is called inside a `.map` array over periods, resulting in many sequential db calls.
**Action:** Use Prisma's aggregation features to group query records to eliminate the N+1 issue, or batch entries by fetching once and mapping in memory.
