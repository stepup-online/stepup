import { Queue } from "bullmq";
import { env } from "../config/env";

export const queueNames = {
  notifications: "notifications",
  buildRuns: "build-runs",
  email: "email",
  outboundMail: "outbound-mail",
  sms: "sms",
  reports: "reports",
  automate: "automate",
  flow: "flow",
  agentTasks: "agent-tasks",
  skillsExecution: "skills-execution",
  workflows: "workflows",
  campaigns: "campaigns"
} as const;

type QueueName = (typeof queueNames)[keyof typeof queueNames];

const queues = new Map<QueueName, Queue>();

export function isQueueEnabled() {
  return Boolean(env.REDIS_URL.trim());
}

export function getQueueConnection() {
  if (!isQueueEnabled()) {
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

function getQueue(name: QueueName) {
  if (queues.has(name)) {
    return queues.get(name)!;
  }

  const queueConnection = getQueueConnection();

  if (!queueConnection) {
    return null;
  }

  const queue = new Queue(name, {
    connection: queueConnection,
    prefix: env.QUEUE_PREFIX
  });

  queues.set(name, queue);
  return queue;
}

type RepeatJobOptions = {
  every?: number;
  pattern?: string;
  tz?: string;
  startDate?: Date | string;
  endDate?: Date | string;
  limit?: number;
};

export async function enqueueJob<TData extends Record<string, unknown>>(
  queueName: QueueName,
  jobName: string,
  data: TData,
  options: {
    delayMs?: number;
    attempts?: number;
    backoffMs?: number;
  } = {}
) {
  const queue = getQueue(queueName);

  if (!queue) {
    return {
      queued: false,
      queueName,
      reason: "Queue disabled because REDIS_URL is not configured."
    };
  }

  const job = await queue.add(jobName, data, {
    delay: options.delayMs ?? 0,
    attempts: options.attempts ?? 1,
    backoff:
      options.attempts && options.attempts > 1 && options.backoffMs
        ? {
            type: "fixed",
            delay: options.backoffMs
          }
        : undefined,
    removeOnComplete: 50,
    removeOnFail: 100
  });

  return {
    queued: true,
    queueName,
    jobId: job.id
  };
}

export async function enqueueRequiredJob<TData extends Record<string, unknown>>(
  queueName: QueueName,
  jobName: string,
  data: TData,
  options: {
    delayMs?: number;
    attempts?: number;
    backoffMs?: number;
  } = {}
) {
  const result = await enqueueJob(queueName, jobName, data, options);

  if (!result.queued || !result.jobId) {
    throw new Error(
      `BullMQ queue "${queueName}" is unavailable. Configure REDIS_URL before running async jobs.`
    );
  }

  return result;
}

export async function ensureRecurringJob<TData extends Record<string, unknown>>(
  queueName: QueueName,
  jobName: string,
  data: TData,
  repeatEveryMs: number,
  options: {
    jobId?: string;
  } = {}
) {
  const queue = getQueue(queueName);

  if (!queue) {
    return {
      scheduled: false,
      queueName,
      reason: "Queue disabled because REDIS_URL is not configured."
    };
  }

  const job = await queue.add(jobName, data, {
    jobId: options.jobId,
    repeat: {
      every: repeatEveryMs
    },
    removeOnComplete: 50,
    removeOnFail: 100
  });

  return {
    scheduled: true,
    queueName,
    jobId: job.id,
    repeatEveryMs
  };
}

export async function scheduleRecurringJob<TData extends Record<string, unknown>>(
  queueName: QueueName,
  jobName: string,
  data: TData,
  repeat: RepeatJobOptions,
  options: {
    jobId: string;
  }
) {
  const queue = getQueue(queueName);

  if (!queue) {
    return {
      queued: false,
      queueName,
      reason: "Queue disabled because REDIS_URL is not configured."
    };
  }

  const job = await queue.add(jobName, data, {
    jobId: options.jobId,
    repeat,
    removeOnComplete: 50,
    removeOnFail: 100
  } as any);

  return {
    queued: true,
    queueName,
    jobId: job.id
  };
}

export function getQueueStatus() {
  return {
    enabled: isQueueEnabled(),
    redisConfigured: isQueueEnabled(),
    prefix: env.QUEUE_PREFIX,
    queues: Object.values(queueNames),
    warning: isQueueEnabled()
      ? null
      : "REDIS_URL is not configured. Async jobs that require BullMQ must fall back to direct execution or fail fast."
  };
}

export async function closeQueueResources() {
  for (const queue of queues.values()) {
    await queue.close();
  }

  queues.clear();
}
