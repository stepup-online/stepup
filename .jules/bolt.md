## 2024-05-24 - N+1 Queries in listPeriods
**Learning:** Found an N+1 query problem in `listPeriods` where it maps over `periods` and awaits `summarizePeriodEntries` for each, leading to O(N) database queries instead of 1.
**Action:** When summarizing related records for a list, use a batched `.findMany({ where: { key: { in: keys } } })` instead of fetching one-by-one inside `Promise.all()`. Always pre-initialize the grouping map with all keys to prevent missing key errors.
