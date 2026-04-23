import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  REDIS_URL: z.string().default(""),
  QUEUE_PREFIX: z.string().default("stepup"),
  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(2),
  DATABASE_URL: z.string().min(1).default("file:./apps/api/prisma/dev.db"),
  APP_ORIGIN: z.string().url().default("http://localhost:3000"),
  FILE_STORAGE_ENDPOINT: z.string().default(""),
  FILE_STORAGE_REGION: z.string().default("us-east-1"),
  FILE_STORAGE_BUCKET: z.string().default("stepup-assets"),
  FILE_STORAGE_ACCESS_KEY: z.string().default(""),
  FILE_STORAGE_SECRET_KEY: z.string().default(""),
  FILE_STORAGE_PUBLIC_BASE_URL: z.string().default(""),
  FILE_STORAGE_LOCAL_ROOT: z.string().default("./storage")
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid StepUp worker environment configuration", parsed.error.flatten().fieldErrors);
  throw new Error("Invalid environment variables");
}

export const env = parsed.data;
