import { SignJWT } from "jose";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const secret = new TextEncoder().encode(process.env.JWT_SECRET || "replace-with-32-plus-char-secret");

async function main() {
  const user = await prisma.user.findFirst({ where: { email: "admin@stepup.net" } });
  if (!user) return;

  const token = await new SignJWT({ sub: user.id, tenantId: user.tenantId, role: user.role, sessionVersion: user.sessionVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(secret);
  console.log(token);
}
main().finally(() => prisma.$disconnect());
