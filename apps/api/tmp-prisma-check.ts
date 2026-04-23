import { DeskChannel, PrismaClient } from "@prisma/client";
const value: DeskChannel = "WEB" as DeskChannel;
const prisma = new PrismaClient();
console.log(value, Boolean(prisma));
