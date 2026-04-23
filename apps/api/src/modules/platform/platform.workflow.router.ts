import type { FastifyInstance } from "fastify";
import { platformService } from "./platform.service";

export async function platformWorkflowRouter(server: FastifyInstance) {
  /* ── 1. Mail → Desk escalation ── */
  server.post<{ Body: { threadId: string; messageId?: string } }>(
    "/api/v1/platform/workflows/mail-to-desk",
    async (request, reply) => {
      const session = request.session!;
      const result = await platformService.runMailToDeskEscalation({
        tenantId: session.tenant.id,
        threadId: request.body.threadId,
        messageId: request.body.messageId ?? null,
        actorId: session.user.id
      });
      return reply.code(201).send(result);
    }
  );

  /* ── 2. Invoice → Books posting ── */
  server.post<{ Body: { invoiceId: string } }>(
    "/api/v1/platform/workflows/invoice-to-books",
    async (request, reply) => {
      const session = request.session!;
      const result = await platformService.runInvoiceToBooksPosting({
        tenantId: session.tenant.id,
        invoiceId: request.body.invoiceId,
        actorId: session.user.id
      });
      return reply.code(201).send(result);
    }
  );

  /* ── 3. Payroll → Books accrual + payout ── */
  server.post<{ Body: { payrollRunId: string } }>(
    "/api/v1/platform/workflows/payroll-to-books",
    async (request, reply) => {
      const session = request.session!;
      const result = await platformService.runPayrollToBooksPosting({
        tenantId: session.tenant.id,
        payrollRunId: request.body.payrollRunId,
        actorId: session.user.id
      });
      return reply.code(201).send(result);
    }
  );

  /* ── 4. Booking → Payment → Calendar ── */
  server.post<{ Body: { checkoutReceiptId: string } }>(
    "/api/v1/platform/workflows/booking-payment-to-calendar",
    async (request, reply) => {
      const session = request.session!;
      const result = await platformService.runBookingPaymentToCalendar({
        tenantId: session.tenant.id,
        checkoutReceiptId: request.body.checkoutReceiptId,
        actorId: session.user.id
      });
      return reply.code(201).send(result);
    }
  );

  /* ── 5. Inventory low stock → Purchase order suggestion ── */
  server.post<{ Body: { inventoryItemId: string } }>(
    "/api/v1/platform/workflows/inventory-low-stock-to-purchase",
    async (request, reply) => {
      const session = request.session!;
      const result = await platformService.runInventoryLowStockToPurchaseSuggestion({
        tenantId: session.tenant.id,
        inventoryItemId: request.body.inventoryItemId,
        actorId: session.user.id
      });
      return reply.code(201).send(result);
    }
  );

  /* ── 6. Live Chat → Desk ticket ── */
  server.post<{ Body: { conversationId: string } }>(
    "/api/v1/platform/workflows/live-chat-to-desk",
    async (request, reply) => {
      const session = request.session!;
      const result = await platformService.runLiveChatToDeskEscalation({
        tenantId: session.tenant.id,
        conversationId: request.body.conversationId,
        actorId: session.user.id
      });
      return reply.code(201).send(result);
    }
  );

  /* ── 7. GST filing → Compliance draft ── */
  server.post<{ Body: { returnId: string } }>(
    "/api/v1/platform/workflows/gst-filing-to-compliance",
    async (request, reply) => {
      const session = request.session!;
      const result = await platformService.runGstFilingToComplianceDraft({
        tenantId: session.tenant.id,
        returnId: request.body.returnId,
        actorId: session.user.id
      });
      return reply.code(201).send(result);
    }
  );
}
