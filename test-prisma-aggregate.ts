import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();
async function run() {
  const result = await db.calendarEvent.aggregate({
    _count: {
      id: true
    },
    where: { tenantId: "some-tenant" }
  });
  console.log(result);
}
run();
