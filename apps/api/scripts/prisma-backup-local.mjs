import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const cwd = process.cwd();
const sourceDb = path.join(cwd, "prisma", "dev.db");
const backupDir = path.join(cwd, "prisma", "backups");

if (!existsSync(sourceDb)) {
  console.error(`No local Prisma database found at ${sourceDb}`);
  process.exit(1);
}

mkdirSync(backupDir, { recursive: true });

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const targetDb = path.join(backupDir, `dev-${stamp}.db`);
copyFileSync(sourceDb, targetDb);

console.log(`Created Prisma backup at ${targetDb}`);
