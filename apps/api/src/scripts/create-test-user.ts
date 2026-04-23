import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
const prisma = new PrismaClient();

async function main() {
  let tenant = await prisma.tenant.findFirst();
  if (!tenant) {
    tenant = await prisma.tenant.create({
      data: { name: "Test Tenant", slug: "test-tenant" }
    });
  }

  let user = await prisma.user.findFirst({ where: { email: "admin@stepup.net" } });
  if (!user) {
    user = await prisma.user.create({
      data: {
        tenantId: tenant.id,
        email: "admin@stepup.net",
        fullName: "Test Admin",
        passwordHash: await hash("password123", 10),
        role: "ADMIN"
      }
    });
  }

  console.log(user.id);
}
main().catch(console.error).finally(() => prisma.$disconnect());
