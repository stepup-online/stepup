import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  applySpendToBudgetSchema,
  attachSpendReceiptSchema,
  createSpendRequestSchema,
  exportSpendRequestsQuerySchema,
  listSpendRequestsQuerySchema,
  spendOpsQuerySchema,
  updateSpendRequestStatusSchema
} from "./spend.schema";
import { spendService } from "./spend.service";

export async function spendRouter(server: FastifyInstance) {
  server.get("/api/v1/spend/requests", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = listSpendRequestsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid spend request query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await spendService.listRequests(request.session!, parsed.data));
  });

  server.get("/api/v1/spend/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await spendService.getSummary(request.session!));
  });

  server.get("/api/v1/spend/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportSpendRequestsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid spend export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await spendService.exportRequests(request.session!, parsed.data));
  });

  server.get("/api/v1/spend/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = spendOpsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid spend ops query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await spendService.getOpsQueue(request.session!, parsed.data));
  });

  server.get("/api/v1/spend/requests/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await spendService.getRequestReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load spend readiness.";
      return reply.code(message === "Spend request not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/spend/requests/:id/accounting-summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await spendService.getRequestAccountingSummary(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load spend accounting summary.";
      return reply.code(message === "Spend request not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/spend/requests", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createSpendRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid spend request payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.code(201).send(await spendService.createRequest(request.session!, parsed.data));
  });

  server.post("/api/v1/spend/requests/:id/receipt", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = attachSpendReceiptSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid spend receipt payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(
        await spendService.attachReceipt(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to attach spend receipt.";
      return reply.code(message === "Spend request not found." ? 404 : 400).send({ message });
    }
  });

  server.put("/api/v1/spend/requests/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateSpendRequestStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid spend status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await spendService.updateStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update spend request.";
      return reply.code(message === "Spend request not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/spend/automation-sweep", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await spendService.runAutomationSweep(request.session!));
  });

  server.post("/api/v1/spend/requests/:id/apply-budget", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = applySpendToBudgetSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid spend budget payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await spendService.applyToBudget(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to apply spend to budget.";
      return reply.code(message.includes("not found") ? 404 : 409).send({ message });
    }
  });
}
