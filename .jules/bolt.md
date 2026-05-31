## 2024-05-31 - Batching sequential database updates in loops
**Learning:** Found an N+1 query issue in `apps/api/src/modules/desk/desk.service.ts` where `prisma.deskTicket.update` was awaited inside a `for` loop, causing up to 50 sequential database round trips.
**Action:** Extract the target IDs into an array during the loop and use a single `prisma.deskTicket.updateMany` with `{ in: ids }` outside the loop to minimize database connections and latency.
