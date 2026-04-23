import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  checkoutCollectionSweepSchema,
  checkoutOpsQuerySchema,
  checkoutSettlementQuerySchema,
  checkoutSettlePageSchema,
  createCheckoutPaymentLinkSchema,
  createCheckoutReceiptSchema,
  createCheckoutPageSchema,
  exportCheckoutQuerySchema,
  listCheckoutPagesQuerySchema,
  updateCheckoutPageSchema,
  updateCheckoutPageStatusSchema,
  verifyCheckoutPaymentSchema
} from "./checkout.schema";
import { checkoutService } from "./checkout.service";

export async function checkoutRouter(server: FastifyInstance) {
  server.get("/api/v1/checkout/pages", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = listCheckoutPagesQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid checkout list query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await checkoutService.listPages(request.session!, parsed.data));
  });

  server.get("/api/v1/checkout/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await checkoutService.getSummary(request.session!));
  });

  server.get("/api/v1/checkout/collection-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await checkoutService.listCollectionQueue(request.session!));
  });

  server.get("/api/v1/checkout/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = checkoutOpsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid checkout ops query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await checkoutService.getOpsQueue(request.session!, parsed.data));
  });

  server.get("/api/v1/checkout/reconciliation-drilldown", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await checkoutService.getReconciliationDrilldown(request.session!));
  });

  server.post("/api/v1/checkout/collection-sweep", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = checkoutCollectionSweepSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid checkout collection sweep payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await checkoutService.runCollectionSweep(request.session!, parsed.data));
  });

  server.get("/api/v1/checkout/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportCheckoutQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid checkout export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await checkoutService.exportData(request.session!, parsed.data));
  });

  server.post("/api/v1/checkout/pages", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createCheckoutPageSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid checkout page payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(await checkoutService.createPage(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create checkout page.";
      return reply.code(409).send({ message });
    }
  });

  server.put("/api/v1/checkout/pages/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateCheckoutPageStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid checkout status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await checkoutService.updateStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update checkout page.";
      return reply.code(message === "Checkout page not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/checkout/pages/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateCheckoutPageSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid checkout page update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await checkoutService.updatePage(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update checkout page.";
      return reply.code(message === "Checkout page not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/checkout/pages/:id/receipts", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await checkoutService.listReceipts(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load checkout receipts.";
      return reply.code(message === "Checkout page not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/checkout/pages/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await checkoutService.getPageReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load checkout readiness.";
      return reply.code(message === "Checkout page not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/checkout/pages/:id/accounting-summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await checkoutService.getPageAccountingSummary(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load checkout accounting summary.";
      return reply.code(message === "Checkout page not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/checkout/pages/:id/receipts", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createCheckoutReceiptSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid checkout receipt payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await checkoutService.createReceipt(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create checkout receipt.";
      return reply.code(message === "Checkout page not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/checkout/pages/:id/payment-link", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createCheckoutPaymentLinkSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid checkout payment-link payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await checkoutService.createPaymentLink(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create checkout payment link.";
      return reply.code(message === "Checkout page not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/public/checkout/pages/:id", async (request, reply) => {
    try {
      return reply.send(
        await checkoutService.getPublicPage(String((request.params as { id: string }).id))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load checkout page.";
      return reply.code(message === "Checkout page not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/public/checkout/pages/:id/verify", async (request, reply) => {
    const parsed = verifyCheckoutPaymentSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid checkout verification payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await checkoutService.verifyPublicPayment(
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to verify checkout payment.";
      return reply.code(message === "Checkout page not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/checkout/settlements", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = checkoutSettlementQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid settlement query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await checkoutService.listSettlements(request.session!, parsed.data));
  });

  server.post("/api/v1/checkout/pages/:id/settle", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = checkoutSettlePageSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid settle payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await checkoutService.settlePage(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to settle checkout page.";
      return reply.code(message === "Checkout page not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/webhooks/razorpay/checkout", async (request, reply) => {
    try {
      const result = await checkoutService.handleRazorpayWebhook(request.body, {
        rawBody: (request as any).rawBody,
        signature: String(request.headers["x-razorpay-signature"] ?? "")
      });
      return reply.send(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to process checkout webhook.";
      return reply.code(409).send({ message });
    }
  });
}
