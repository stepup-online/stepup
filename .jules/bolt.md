## $(date +%Y-%m-%d) - Optimize desk automation batch to prevent N+1 query
**Learning:** Found an N+1 query bottleneck in `desk.service.ts` where tickets were updated sequentially in a loop during SLA escalation batch processes.
**Action:** Always batch database updates outside of loops. When processing a batch of items (like ticket SLA escalations), collect the IDs and use `prisma.model.updateMany` to perform the update in a single query, significantly reducing database load.
