import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createInvoiceCreditNoteSchema,
  createInvoiceSchema,
  invoiceCollectionSweepSchema,
  invoiceOpsQuerySchema,
  invoicePaymentLinkSchema,
  invoicePaymentVerifySchema,
  invoiceReminderSchema,
  updateInvoiceStatusSchema
} from "./invoicing.schema";
import { invoicingService } from "./invoicing.service";

export async function invoicingRouter(server: FastifyInstance) {
  server.get("/api/v1/invoicing/invoices", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await invoicingService.listInvoices(request.session!));
  });

  server.get("/api/v1/invoicing/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await invoicingService.getSummary(request.session!));
  });

  server.get("/api/v1/invoicing/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = invoiceOpsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid invoice ops query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await invoicingService.getOpsQueue(request.session!, parsed.data));
  });

  server.get("/api/v1/invoicing/collections-drilldown", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await invoicingService.getCollectionsDrilldown(request.session!));
  });

  server.post("/api/v1/invoicing/collection-sweep", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = invoiceCollectionSweepSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid invoice collection sweep payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await invoicingService.runCollectionSweep(request.session!, parsed.data));
  });

  server.get("/api/v1/invoicing/invoices/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await invoicingService.getInvoiceReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load invoice readiness.";
      return reply.code(message === "Invoice not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/invoicing/invoices/:id/accounting-summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await invoicingService.getInvoiceAccountingSummary(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load invoice accounting summary.";
      return reply.code(message === "Invoice not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/invoicing/invoices", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createInvoiceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid invoice payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await invoicingService.createInvoice(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create invoice.";
      return reply.code(message === "Invoice number already exists." ? 409 : 400).send({ message });
    }
  });

  server.put("/api/v1/invoicing/invoices/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateInvoiceStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid invoice status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await invoicingService.updateInvoiceStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update invoice.";
      return reply.code(message === "Invoice not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/invoicing/invoices/:id/pdf", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await invoicingService.generateInvoicePdf(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to generate invoice PDF.";
      return reply.code(message === "Invoice not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/invoicing/invoices/:id/reminders", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = invoiceReminderSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid reminder payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await invoicingService.sendReminder(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to queue invoice reminder.";
      return reply.code(
        message === "Invoice not found." ? 404 : message === "Invoice does not have a customer email." ? 409 : 400
      ).send({ message });
    }
  });

  server.get("/api/v1/invoicing/invoices/:id/credit-notes", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await invoicingService.listCreditNotes(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load invoice credit notes.";
      return reply.code(message === "Invoice not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/invoicing/invoices/:id/credit-notes", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createInvoiceCreditNoteSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid invoice credit-note payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(
        await invoicingService.createCreditNote(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create invoice credit note.";
      return reply.code(message === "Invoice not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/invoicing/invoices/:id/payment-link", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = invoicePaymentLinkSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid payment-link payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await invoicingService.createPaymentLink(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create payment link.";
      return reply.code(message === "Invoice not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/invoicing/invoices/:id/verify-payment", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = invoicePaymentVerifySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid payment verification payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await invoicingService.verifyPayment(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to verify invoice payment.";
      return reply.code(message === "Invoice not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/public/invoicing/payment-pages/:token", async (request, reply) => {
    try {
      return reply.send(
        await invoicingService.getPublicPaymentPage(
          String((request.params as { token: string }).token)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load invoice payment page.";
      return reply.code(message === "Invoice payment page not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/public/invoicing/payment-pages/:token/verify", async (request, reply) => {
    const parsed = invoicePaymentVerifySchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid invoice payment verification payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await invoicingService.verifyPublicPayment(
          String((request.params as { token: string }).token),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to verify invoice payment.";
      return reply.code(message === "Invoice payment page not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/webhooks/razorpay/invoices", async (request, reply) => {
    try {
      const result = await invoicingService.handleRazorpayWebhook(request.body, {
        rawBody: (request as any).rawBody,
        signature: String(request.headers["x-razorpay-signature"] ?? "")
      });
      return reply.send(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to process invoice webhook.";
      return reply.code(409).send({ message });
    }
  });
}
