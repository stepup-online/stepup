import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  billingOpsQuerySchema,
  cloneBillingPlanSchema,
  createBillingCollectionLinkSchema,
  createBillingSubscriptionSchema,
  createBillingPlanSchema,
  exportBillingQuerySchema,
  listBillingPlansQuerySchema,
  renewBillingSubscriptionSchema,
  revenueRecognitionSchema,
  subscriptionLifecycleSchema,
  updateBillingSubscriptionSchema,
  updateBillingPlanSchema,
  updateBillingPlanStatusSchema
} from "./billing.schema";
import { billingService } from "./billing.service";

export async function billingRouter(server: FastifyInstance) {
  server.get("/api/v1/billing/plans", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = listBillingPlansQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid billing list query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await billingService.listPlans(request.session!, parsed.data));
  });

  server.get("/api/v1/billing/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await billingService.getSummary(request.session!));
  });

  server.get("/api/v1/billing/dunning-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await billingService.listDunningQueue(request.session!));
  });
  server.get("/api/v1/billing/dunning-drilldown", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await billingService.getDunningDrilldown(request.session!));
  });

  server.get("/api/v1/billing/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = billingOpsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid billing ops query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await billingService.getOpsQueue(request.session!, parsed.data));
  });

  server.get("/api/v1/billing/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportBillingQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid billing export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await billingService.exportData(request.session!, parsed.data));
  });

  server.post("/api/v1/billing/plans", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createBillingPlanSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid billing plan payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(await billingService.createPlan(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create billing plan.";
      return reply.code(409).send({ message });
    }
  });

  server.put("/api/v1/billing/plans/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateBillingPlanStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid billing status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await billingService.updateStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update billing plan.";
      return reply.code(message === "Billing plan not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/billing/plans/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateBillingPlanSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid billing plan update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await billingService.updatePlan(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update billing plan.";
      return reply.code(message === "Billing plan not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/billing/plans/:id/subscriptions", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await billingService.listSubscriptions(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load billing subscriptions.";
      return reply.code(message === "Billing plan not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/billing/plans/:id/subscriptions", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createBillingSubscriptionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid billing subscription payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await billingService.createSubscription(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create billing subscription.";
      return reply.code(message === "Billing plan not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/billing/plans/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await billingService.getPlanReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load billing plan readiness.";
      return reply.code(message === "Billing plan not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/billing/plans/:id/accounting-summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await billingService.getPlanAccountingSummary(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to load billing plan accounting summary.";
      return reply.code(message === "Billing plan not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/billing/subscriptions/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await billingService.getSubscriptionReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to load billing subscription readiness.";
      return reply.code(message === "Billing subscription not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/billing/subscriptions/:id/accounting-summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await billingService.getSubscriptionAccountingSummary(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to load billing subscription accounting summary.";
      return reply.code(message === "Billing subscription not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/billing/subscriptions/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateBillingSubscriptionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid billing subscription update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await billingService.updateSubscription(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update billing subscription.";
      return reply.code(message === "Billing subscription not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/billing/subscriptions/:id/renew", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = renewBillingSubscriptionSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid billing renewal payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await billingService.renewSubscription(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to renew billing subscription.";
      return reply.code(
        message === "Billing subscription not found." ? 404 : 409
      ).send({ message });
    }
  });
  server.post("/api/v1/billing/dunning-sweep", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await billingService.runDunningSweep(request.session!));
  });

  server.post("/api/v1/billing/renewal-sweep", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await billingService.runRenewalSweep(request.session!));
  });

  server.post("/api/v1/billing/subscriptions/:id/collection-link", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createBillingCollectionLinkSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid billing collection-link payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await billingService.createCollectionLink(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create billing collection link.";
      return reply.code(message === "Billing subscription not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/billing/revenue-recognition", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await billingService.getRevenueRecognitionSummary(request.session!));
  });

  server.post("/api/v1/billing/subscriptions/:id/recognize-revenue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = revenueRecognitionSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid revenue recognition payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await billingService.recognizeRevenue(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to recognize revenue.";
      return reply.code(message === "Billing subscription not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/billing/subscriptions/:id/lifecycle", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = subscriptionLifecycleSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid subscription lifecycle payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await billingService.applySubscriptionLifecycle(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to apply subscription lifecycle.";
      return reply.code(message === "Billing subscription not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/billing/plans/:id/clone", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = cloneBillingPlanSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid clone plan payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(
        await billingService.clonePlan(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to clone billing plan.";
      return reply.code(message === "Billing plan not found." ? 404 : 409).send({ message });
    }
  });
}
