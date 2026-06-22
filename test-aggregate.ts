import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();
async function run() {
  const result = await db.calendarEvent.groupBy({
    by: ['status'],
    _count: {
      id: true
    },
    where: { tenantId: "some-tenant" }
  });
  console.log(result);
}
// run(); // just typing check
