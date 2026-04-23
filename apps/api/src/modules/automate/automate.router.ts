import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  automateOpsQuerySchema,
  createWorkflowSchema,
  exportAutomateQuerySchema,
  runWorkflowSchema,
  updateWorkflowSchema
} from "./automate.schema";
import { automateService } from "./automate.service";

export async function automateRouter(server: FastifyInstance) {
  server.get("/api/v1/automate/templates", async (_request, reply) => {
    return reply.send(automateService.listTemplates());
  });
  server.get("/api/v1/automate/workflows", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await automateService.listWorkflows(request.session!));
  });
  server.get("/api/v1/automate/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await automateService.getSummary(request.session!));
  });
  server.get("/api/v1/automate/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = automateOpsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid automate ops query.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await automateService.getOpsQueue(request.session!, parsed.data.workflowId));
  });
  server.get("/api/v1/automate/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportAutomateQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid automate export query.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await automateService.exportData(request.session!, parsed.data));
  });
  server.post("/api/v1/automate/workflows", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createWorkflowSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid workflow payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await automateService.createWorkflow(request.session!, parsed.data));
  });
  server.get("/api/v1/automate/workflows/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await automateService.getWorkflowReadiness(request.session!, String((request.params as { id: string }).id)));
  });
  server.patch("/api/v1/automate/workflows/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateWorkflowSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid workflow update payload.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await automateService.updateWorkflow(request.session!, String((request.params as { id: string }).id), parsed.data));
  });
  server.post("/api/v1/automate/workflows/:id/run", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = runWorkflowSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid workflow run payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await automateService.runWorkflow(request.session!, String((request.params as { id: string }).id), parsed.data));
  });
  server.post("/api/v1/automate/runs/:id/retry", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.code(201).send(await automateService.retryRun(request.session!, String((request.params as { id: string }).id)));
  });
}
