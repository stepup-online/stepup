import { PrismaClient } from '@prisma/client';
const db = new PrismaClient();
async function run() {
  await db.calendarEvent.count({ where: { meetRoomId: { not: null } } });
  console.log("OK");
}
run();
