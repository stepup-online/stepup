import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createPurchaseBillSchema,
  createPurchaseRfqSchema,
  createPurchaseOrderSchema,
  listPurchaseOrdersQuerySchema,
  purchaseOpsQuerySchema,
  recordPurchaseBillPaymentSchema,
  receivePurchaseOrderSchema,
  createVendorSchema,
  updatePurchaseBillSchema,
  updatePurchaseRfqStatusSchema,
  updatePurchaseOrderStatusSchema
} from "./purchase.schema";
import { purchaseService } from "./purchase.service";

export async function purchaseRouter(server: FastifyInstance) {
  server.get("/api/v1/purchase/vendors", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await purchaseService.listVendors(request.session!));
  });

  server.get("/api/v1/purchase/orders", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = listPurchaseOrdersQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid purchase order query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await purchaseService.listOrders(request.session!, parsed.data));
  });

  server.get("/api/v1/purchase/orders/:id/receipts", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await purchaseService.listReceipts(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load purchase receipts.";
      return reply.code(message === "Purchase order not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/purchase/orders/:id/bills", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await purchaseService.listBills(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load purchase bills.";
      return reply.code(message === "Purchase order not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/purchase/bills/:id/settlement-summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await purchaseService.getBillSettlementSummary(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load purchase bill settlement summary.";
      return reply.code(message === "Purchase bill not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/purchase/rfqs", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await purchaseService.listRfqs(request.session!));
  });

  server.get("/api/v1/purchase/vendor-scorecards", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await purchaseService.listVendorScorecards(request.session!));
  });

  server.get("/api/v1/purchase/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await purchaseService.getSummary(request.session!));
  });

  server.get("/api/v1/purchase/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = purchaseOpsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid purchase ops query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await purchaseService.getOpsQueue(request.session!, parsed.data));
  });

  server.get("/api/v1/purchase/orders/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await purchaseService.getOrderReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load purchase readiness.";
      return reply.code(message === "Purchase order not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/purchase/vendors", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createVendorSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid vendor payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.code(201).send(await purchaseService.createVendor(request.session!, parsed.data));
  });

  server.post("/api/v1/purchase/orders", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createPurchaseOrderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid purchase order payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await purchaseService.createOrder(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create purchase order.";
      return reply.code(message === "Vendor not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/purchase/rfqs", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createPurchaseRfqSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid purchase RFQ payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await purchaseService.createRfq(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create RFQ.";
      return reply.code(message === "Vendor not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/purchase/orders/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updatePurchaseOrderStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid purchase status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await purchaseService.updateOrderStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update purchase order.";
      return reply.code(message === "Purchase order not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/purchase/orders/:id/receive", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = receivePurchaseOrderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid purchase receipt payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await purchaseService.receiveOrder(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to receive purchase order.";
      return reply.code(
        message === "Purchase order not found." || message === "Inventory item not found." ? 404 : 409
      ).send({ message });
    }
  });

  server.post("/api/v1/purchase/orders/:id/bills", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createPurchaseBillSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid purchase bill payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(
        await purchaseService.createBill(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create purchase bill.";
      return reply.code(message === "Purchase order not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/purchase/bills/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updatePurchaseBillSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid purchase bill update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await purchaseService.updateBill(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update purchase bill.";
      return reply.code(message === "Purchase bill not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/purchase/bills/:id/payment", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = recordPurchaseBillPaymentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid purchase bill payment payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await purchaseService.recordBillPayment(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to record purchase bill payment.";
      return reply.code(message === "Purchase bill not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/purchase/rfqs/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updatePurchaseRfqStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid RFQ status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await purchaseService.updateRfqStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update RFQ.";
      return reply.code(message === "Purchase RFQ not found." ? 404 : 409).send({ message });
    }
  });
}
