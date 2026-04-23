import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const cwd = process.cwd();
const envFile = path.join(cwd, ".env");
const envExampleFile = path.join(cwd, ".env.example");
const prismaDir = path.join(cwd, "prisma");

mkdirSync(prismaDir, { recursive: true });

function parseDatabaseUrl(source) {
  const match = source.match(/^DATABASE_URL=(.+)$/m);
  return match ? match[1].trim() : "";
}

const envSource = existsSync(envFile)
  ? readFileSync(envFile, "utf8")
  : existsSync(envExampleFile)
    ? readFileSync(envExampleFile, "utf8")
    : "";

const databaseUrl = parseDatabaseUrl(envSource);
const relativeDbPath = databaseUrl.startsWith("file:")
  ? databaseUrl.slice("file:".length)
  : "";
const resolvedDbPath = relativeDbPath ? path.resolve(cwd, relativeDbPath) : "";

console.log(JSON.stringify({
  envFileExists: existsSync(envFile),
  envExampleExists: existsSync(envExampleFile),
  databaseUrl: databaseUrl || null,
  resolvedDbPath: resolvedDbPath || null,
  dbFileExists: resolvedDbPath ? existsSync(resolvedDbPath) : false,
  prismaDir
}, null, 2));
