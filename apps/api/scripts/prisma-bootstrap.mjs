import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import process from "node:process";

const cwd = process.cwd();
const envFile = path.join(cwd, ".env");
const envExampleFile = path.join(cwd, ".env.example");
const prismaDir = path.join(cwd, "prisma");
const dbFile = path.join(prismaDir, "dev.db");

if (!existsSync(envFile) && existsSync(envExampleFile)) {
  copyFileSync(envExampleFile, envFile);
  console.log("Created apps/api/.env from .env.example");
}

mkdirSync(prismaDir, { recursive: true });

const commands = [
  ["pnpm.cmd", ["exec", "prisma", "validate", "--schema", "prisma/schema.prisma"], "validate"],
  ["pnpm.cmd", ["exec", "prisma", "generate", "--schema", "prisma/schema.prisma"]],
  ["pnpm.cmd", ["exec", "prisma", "db", "push", "--schema", "prisma/schema.prisma"], "db-push"],
  ["pnpm.cmd", ["exec", "prisma", "migrate", "status", "--schema", "prisma/schema.prisma"], "status"]
];

for (const [command, args, label = "step"] of commands) {
  const result = spawnSync(command, args, {
    cwd,
    stdio: "inherit",
    shell: true
  });

  if (result.status !== 0) {
    if (label === "db-push") {
      console.error("");
      console.error("Prisma bootstrap reached db push but the local schema engine failed.");
      console.error("Use `pnpm prisma:doctor` to confirm env and DB path, and `pnpm prisma:backup` before retrying.");
    }
    process.exit(result.status ?? 1);
  }
}

console.log(`Prisma local bootstrap complete. Database file: ${dbFile}`);
