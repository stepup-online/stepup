import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.coerce.number().int().positive().default(4000),
  APP_ORIGIN: z.string().url().default("http://localhost:3000"),
  API_ORIGIN: z.string().url().default("http://localhost:4000"),
  CORS_ORIGINS: z.string().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1).default("file:./prisma/dev.db"),
  REDIS_URL: z.string().default(""),
  QUEUE_PREFIX: z.string().default("stepup"),
  REPORTS_SCHEDULER_ENABLED: z.coerce.boolean().default(true),
  REPORTS_SCHEDULER_INTERVAL_SECONDS: z.coerce.number().int().positive().default(300),
  FILE_STORAGE_ENDPOINT: z.string().default(""),
  FILE_STORAGE_REGION: z.string().default("us-east-1"),
  FILE_STORAGE_BUCKET: z.string().default("stepup-assets"),
  FILE_STORAGE_ACCESS_KEY: z.string().default(""),
  FILE_STORAGE_SECRET_KEY: z.string().default(""),
  FILE_STORAGE_PUBLIC_BASE_URL: z.string().default(""),
  FILE_STORAGE_LOCAL_ROOT: z.string().default("./storage"),
  OLLAMA_HOST: z.string().default("http://localhost:11434"),
  OLLAMA_MODEL: z.string().default("llama3.2"),
  LIVEKIT_URL: z.string().default(""),
  LIVEKIT_API_KEY: z.string().default(""),
  LIVEKIT_API_SECRET: z.string().default(""),
  JWT_SECRET: z.string().min(32),
  ADVERTISER_JWT_SECRET: z.string().min(32),
  VAULT_ENCRYPTION_KEY: z.string().min(16),
  RAZORPAY_KEY_ID: z.string().default(""),
  RAZORPAY_KEY_SECRET: z.string().default(""),
  SMTP_HOST: z.string().default(""),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().default(""),
  SMTP_PASS: z.string().default(""),
  SMTP_FROM: z.string().email().default("support@stepup-online.net"),
  AD_EMAIL_FROM: z.string().default("ads@stepup-online.net"),
  SUPPORT_EMAIL_FROM: z.string().default("support@stepup-online.net"),
  AD_ADMIN_PASSWORD: z.string().min(8).default("stepup-admin-ads"),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(250),
  RATE_LIMIT_WINDOW: z.string().default("1 minute"),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(8),
  AUTH_RATE_LIMIT_WINDOW: z.string().default("1 minute"),
  PASSWORD_RESET_TOKEN_TTL_MINUTES: z.coerce.number().int().positive().default(30),
  HSTS_MAX_AGE: z.coerce.number().int().positive().default(31536000),
  CSP_REPORT_ONLY: z.coerce.boolean().default(false),
  SESSION_ROTATION_ENABLED: z.coerce.boolean().default(false),
  MFA_TOTP_ISSUER: z.string().min(1).default("StepUp"),
  OAUTH_GOOGLE_CLIENT_ID: z.string().default(""),
  OAUTH_GOOGLE_CLIENT_SECRET: z.string().default(""),
  OAUTH_MICROSOFT_CLIENT_ID: z.string().default(""),
  OAUTH_MICROSOFT_CLIENT_SECRET: z.string().default(""),
  BCRYPT_ROUNDS: z.coerce.number().int().positive().default(12),
  PASSWORD_MIN_LENGTH: z.coerce.number().int().positive().default(10),
  SENSITIVE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(8),
  SENSITIVE_RATE_LIMIT_WINDOW: z.string().default("1 minute")
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid StepUp API environment configuration", parsed.error.flatten().fieldErrors);
  throw new Error("Invalid environment variables");
}

export const env = parsed.data;

export const corsOrigins = env.CORS_ORIGINS.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
