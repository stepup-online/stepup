import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  budgetAlertSweepSchema,
  budgetOpsQuerySchema,
  exportBudgetQuerySchema,
  budgetSummaryQuerySchema,
  createBudgetAllocationSchema,
  listBudgetAllocationsQuerySchema,
  reviewBudgetSweepSchema,
  updateBudgetAllocationSchema
} from "./budget.schema";
import { budgetService } from "./budget.service";

export async function budgetRouter(server: FastifyInstance) {
  server.get("/api/v1/budget/allocations", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = listBudgetAllocationsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid budget query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await budgetService.listAllocations(request.session!, parsed.data));
  });

  server.get("/api/v1/budget/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = budgetSummaryQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid budget summary query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await budgetService.getSummary(request.session!));
  });

  server.get("/api/v1/budget/review-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = reviewBudgetSweepSchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid budget review query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await budgetService.listReviewQueue(request.session!, parsed.data));
  });

  server.get("/api/v1/budget/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = budgetOpsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid budget ops query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await budgetService.getOpsQueue(request.session!, parsed.data));
  });

  server.get("/api/v1/budget/allocations/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await budgetService.getAllocationReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to load budget allocation readiness.";
      return reply.code(message === "Budget allocation not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/budget/allocations/:id/accounting-summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await budgetService.getAllocationAccountingSummary(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to load budget allocation accounting summary.";
      return reply.code(message === "Budget allocation not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/budget/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportBudgetQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid budget export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await budgetService.exportAllocations(request.session!, parsed.data));
  });

  server.post("/api/v1/budget/allocations", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createBudgetAllocationSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid budget payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.code(201).send(await budgetService.createAllocation(request.session!, parsed.data));
  });

  server.post("/api/v1/budget/alert-sweep", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = budgetAlertSweepSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid budget alert payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await budgetService.runAlertSweep(request.session!, parsed.data));
  });

  server.put("/api/v1/budget/allocations/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateBudgetAllocationSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid budget update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await budgetService.updateAllocation(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update budget allocation.";
      return reply.code(message === "Budget allocation not found." ? 404 : 409).send({ message });
    }
  });
}
