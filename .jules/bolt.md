## YYYY-MM-DD - Bulk Database Updates Instead of Loops
**Learning:** Found an N+1 performance bottleneck in desk automation loops, causing multiple single `update` calls inside `.slice()` processing iterations.
**Action:** Always batch database updates using Prisma's `updateMany` instead of looping through items to update them individually, especially in batch background operations.
