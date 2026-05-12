import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function run() {
  console.log("Testing aggregate...");
  try {
     const bankAccounts = await prisma.bookAccount.aggregate({
        where: { tenantId: "test", category: "ASSET" },
        _count: { _all: true },
        _sum: { balance: true }
     });

     const invoices = await prisma.invoice.groupBy({
        by: ['status'],
        where: { tenantId: "test", status: { in: ["SENT", "OVERDUE", "PARTIAL"] } },
        _count: { _all: true },
        _sum: { totalAmount: true }
     });
     console.log("Success:", { bankAccounts, invoices });
  } catch(e) {
     console.error(e);
  }
}

run();
