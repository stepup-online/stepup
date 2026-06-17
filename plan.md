1. We modified `apps/api/src/modules/budget/budget.service.ts` to use `count` instead of `findMany(...).length` to prevent fetching records into memory just to check if they exist.
2. We modified `apps/api/src/modules/space/space.service.ts` to use `count` instead of `findMany(...).length` for the same reason.
3. We modified `apps/api/src/modules/calendar/calendar.service.ts` to use `count` and `groupBy` instead of `findMany(...).filter(...).length` for the same reason.
4. We created `.jules/bolt.md` to record the critical performance learning about avoiding full query fetching just to count items, prioritizing Prisma's native `count` aggregations.
5. `pnpm test` runs successfully.
6. The `lint` command fails due to pre-existing errors in other backend modules (like manufacturing, sites, space comment issues, tables, etc) which were not touched by our change. As per instructions, we do not need to resolve pre-existing lint errors in unrelated files.
