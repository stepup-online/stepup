## 2026-05-22 - Prisma findMany Memory Bloat
**Learning:** Loading lists of entities using `findMany` just to check `.length` causes memory bloat and OOM risks, and how using `count` natively solves this.
**Action:** Always use `prisma.count` instead of `prisma.findMany` when only the number of records is needed.
