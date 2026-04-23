import { startWorkerRuntime } from "./lib/workers.js";

void startWorkerRuntime().catch((error: unknown) => {
  console.error("StepUp worker failed to start", error);
  process.exit(1);
});
