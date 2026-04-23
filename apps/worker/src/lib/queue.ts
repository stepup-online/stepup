import { env } from "../config/env.js";

export const queueNames = {
  notifications: "notifications",
  buildRuns: "build-runs",
  email: "email",
  sms: "sms",
  reports: "reports",
  automate: "automate",
  flow: "flow",
  workflows: "workflows",
  deskAutomation: "desk-automation"
} as const;

export type WorkerQueueName = (typeof queueNames)[keyof typeof queueNames];

export function isRedisConfigured() {
  return Boolean(env.REDIS_URL.trim());
}

export function getRedisConnection() {
  if (!isRedisConfigured()) {
    return null;
  }

  const parsed = new URL(env.REDIS_URL);

  return {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 6379,
    username: parsed.username || undefined,
    password: parsed.password || undefined,
    db: parsed.pathname && parsed.pathname !== "/" ? Number(parsed.pathname.slice(1)) : 0,
    tls: parsed.protocol === "rediss:" ? {} : undefined,
    maxRetriesPerRequest: null
  };
}
