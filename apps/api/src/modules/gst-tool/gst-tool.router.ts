import type { FastifyInstance } from "fastify";
import {
  calculateGstInvoiceSchema,
  gstInvoiceListQuerySchema,
  saveGstInvoiceSchema
} from "./gst-tool.schema";
import { gstToolService } from "./gst-tool.service";

export async function gstToolRouter(server: FastifyInstance) {
  server.get("/api/gst/hsn/search", async (request, reply) => {
    const query = String((request.query as { q?: string }).q ?? "");
    return reply.send({ items: gstToolService.searchHsnCodes(query) });
  });

  server.post("/api/gst/calculate", async (request, reply) => {
    const parsed = calculateGstInvoiceSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid GST calculation payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(gstToolService.calculateInvoice(parsed.data));
    } catch (error) {
      return reply.code(400).send({ message: error instanceof Error ? error.message : "Unable to calculate GST." });
    }
  });

  server.post("/api/gst/generate-pdf", async (request, reply) => {
    const parsed = calculateGstInvoiceSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid GST invoice payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      const pdfBuffer = await gstToolService.generatePdfBuffer(parsed.data);
      return reply
        .header("Content-Disposition", `inline; filename="${parsed.data.invoiceNumber ?? "gst-invoice"}.pdf"`)
        .type("application/pdf")
        .send(pdfBuffer);
    } catch (error) {
      return reply.code(500).send({
        message: error instanceof Error ? error.message : "Unable to generate invoice PDF."
      });
    }
  });

  server.post("/api/gst/save", async (request, reply) => {
    const parsed = saveGstInvoiceSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid GST invoice save payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      const created = await gstToolService.saveInvoice(parsed.data, request.session);
      return reply.code(201).send(created);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to save GST invoice.";
      return reply.code(400).send({ message });
    }
  });

  server.get("/api/gst/invoices", async (request, reply) => {
    const parsed = gstInvoiceListQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid invoice list query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(await gstToolService.listInvoices(parsed.data, request.session));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to list GST invoices.";
      return reply.code(message.includes("sessionId is required") ? 401 : 400).send({ message });
    }
  });
}
