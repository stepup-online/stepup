"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const value = "WEB";
const prisma = new client_1.PrismaClient();
console.log(value, Boolean(prisma));
