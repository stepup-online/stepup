## 2024-05-30 - [PERF] Resolve N+1 query in listPeriods
**Learning:** Found an N+1 query vulnerability in `listPeriods` of `timesheets.service.ts` where database queries `summarizePeriodEntries` were executed inside a `Promise.all` + `Array.map` loop.
**Action:** Replaced the N+1 `Promise.all` loop with a single batch fetch using Prisma's `in` clause to pull all relevant `timesheetEntry` records at once.
