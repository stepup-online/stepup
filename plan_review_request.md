1. **Optimize `getSummary` in `apps/api/src/modules/salon/salon.service.ts`**
   - Replace the memory-heavy `prisma.findMany()` calls with `prisma.count()` and specific `where` clauses.
   - This prevents loading entire table records into memory just to determine their length or filter them, which reduces memory footprint and improves database response time significantly.
   - I will add a comment `// ⚡ Bolt Optimization: ...` to describe the optimization and its impact.

2. **Add a journal entry to `.jules/bolt.md`**
   - Record the critical learning that loading lists of entities using `findMany` just to check `.length` causes memory bloat and OOM risks, and how using `count` natively solves this.

3. **Complete pre-commit steps**
   - Complete pre-commit steps to ensure proper testing, verification, review, and reflection are done.

4. **Submit the change**
   - After passing all tests, I will submit the PR with title format "⚡ Bolt: [performance improvement]" and description matching Bolt's format.
