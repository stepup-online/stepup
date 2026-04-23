import { Worker } from "bullmq";
import { env } from "../config/env.js";
import {
  handleAutomateJob,
  handleBuildRun,
  handleEmailJob,
  handleFlowJob,
  handleNotificationJob,
  handleReportsJob,
  handleSmsJob,
  shutdownWorkerHandlers,
  handleDeskAutomationSweepJob
} from "./handlers.js";
import { getRedisConnection, isRedisConfigured, queueNames, type WorkerQueueName } from "./queue.js";

type WorkerEntry = {
  queueName: WorkerQueueName;
  description: string;
  processor: (job: any) => Promise<any>;
};

const workerDefinitions: WorkerEntry[] = [
  { queueName: queueNames.notifications, description: "notification fanout", processor: handleNotificationJob },
  { queueName: queueNames.buildRuns, description: "build run execution", processor: handleBuildRun },
  { queueName: queueNames.email, description: "email delivery", processor: handleEmailJob },
  { queueName: queueNames.sms, description: "sms delivery", processor: handleSmsJob },
  { queueName: queueNames.reports, description: "report generation", processor: handleReportsJob },
  { queueName: queueNames.automate, description: "workflow execution", processor: handleAutomateJob },
  { queueName: queueNames.flow, description: "flow execution", processor: handleFlowJob },
  { queueName: queueNames.deskAutomation, description: "desk automation sweep", processor: handleDeskAutomationSweepJob }
];

export async function startWorkerRuntime() {
  if (!isRedisConfigured()) {
    console.log("StepUp worker idle: REDIS_URL not configured, BullMQ workers are disabled.");
    return;
  }

  const connection = getRedisConnection();
  if (!connection) {
    console.log("StepUp worker idle: queue connection unavailable.");
    return;
  }

  const workers = workerDefinitions.map((definition) => {
    const worker = new Worker(definition.queueName, definition.processor, {
      connection: connection as any,
      prefix: env.QUEUE_PREFIX,
      concurrency: env.WORKER_CONCURRENCY
    });

    worker.on("completed", (job, result) => {
      console.log(
        `[worker:${definition.queueName}] completed ${job.name}:${job.id}`,
        result
      );
    });

    worker.on("failed", (job, error: Error) => {
      console.error(`[worker:${definition.queueName}] failed ${job?.name}:${job?.id}`, error);
    });

    worker.on("error", (error: Error) => {
      console.error(`[worker:${definition.queueName}] runtime error`, error);
    });

    console.log(`[worker:${definition.queueName}] listening for ${definition.description}`);
    return worker;
  });

  const shutdown = async () => {
    await Promise.all(workers.map((worker) => worker.close()));
    await shutdownWorkerHandlers();
  };

  const onSignal = (signal: NodeJS.Signals) => {
    console.log(`StepUp worker received ${signal}, shutting down...`);
    void shutdown()
      .catch((error) => {
        console.error("StepUp worker shutdown failed", error);
      })
      .finally(() => {
        process.exit(0);
      });
  };

  process.once("SIGINT", onSignal);
  process.once("SIGTERM", onSignal);
}
