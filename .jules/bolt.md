## 2026-05-30 - [Optimize Bulk Ticket Escalation]
**Learning:** Found an N+1 query issue in desk.service.ts where multiple 'await prisma.deskTicket.update' calls were made in a loop when handling bulk SLA escalations. Replaced with collecting IDs and using a single 'await prisma.deskTicket.updateMany' call.
**Action:** Always prefer bulk update operations (like updateMany) instead of individual update calls inside loops when modifying multiple records simultaneously.
