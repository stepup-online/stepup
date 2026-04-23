import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createGstPortalAdapterSchema,
  createGstReturnSchema,
  exportGstQuerySchema,
  gstEInvoiceSchema,
  gstEWayBillSchema,
  gstFilingFlowSchema,
  gstPeriodSchema,
  gstPortalSyncSchema,
  gstReconcileSchema,
  updateGstReturnSchema
} from "./gst.schema";
import { gstService } from "./gst.service";

export async function gstRouter(server: FastifyInstance) {
  server.get("/api/v1/gst/returns", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await gstService.listReturns(request.session!));
  });
  server.get("/api/v1/gst/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await gstService.getSummary(request.session!));
  });
  server.get("/api/v1/gst/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportGstQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid GST export query.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await gstService.exportData(request.session!, parsed.data));
  });
  server.post("/api/v1/gst/returns", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createGstReturnSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid GST payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await gstService.createReturn(request.session!, parsed.data));
  });
  server.get("/api/v1/gst/gstr-3b/:period", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = gstPeriodSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid GST period.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await gstService.calculateGstr3b(request.session!, parsed.data.period));
  });
  server.get("/api/v1/gst/compliance-drafts/:period", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = gstPeriodSchema.safeParse(request.params);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid GST period.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await gstService.getComplianceDrafts(request.session!, parsed.data.period));
  });
  server.get("/api/v1/gst/returns/:id/accounting-summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await gstService.getReturnAccountingSummary(request.session!, String((request.params as { id: string }).id)));
  });
  server.put("/api/v1/gst/returns/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateGstReturnSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid GST update payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.send(await gstService.updateReturn(request.session!, String((request.params as { id: string }).id), parsed.data));
  });

  server.get("/api/v1/gst/portal-adapters", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await gstService.listPortalAdapters(request.session!));
  });
  server.post("/api/v1/gst/portal-adapters", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createGstPortalAdapterSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid GST portal adapter payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await gstService.createPortalAdapter(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create GST portal adapter.";
      return reply.code(409).send({ message });
    }
  });
  server.post("/api/v1/gst/portal-adapters/:id/sync", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = gstPortalSyncSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid GST sync payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(
        await gstService.syncPortalAdapter(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to sync GST portal adapter.";
      return reply.code(message === "GST portal adapter not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/gst/reconcile", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = gstReconcileSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid GST reconcile payload.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await gstService.reconcile(request.session!, parsed.data));
  });

  server.post("/api/v1/gst/returns/:id/file", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = gstFilingFlowSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid GST filing payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await gstService.fileReturn(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to file GST return.";
      return reply.code(message === "GST return not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/gst/e-invoices", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await gstService.listEInvoices(request.session!));
  });
  server.post("/api/v1/gst/e-invoices", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = gstEInvoiceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid e-invoice payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await gstService.createEInvoice(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create e-invoice record.";
      return reply.code(409).send({ message });
    }
  });

  server.get("/api/v1/gst/e-way-bills", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await gstService.listEWayBills(request.session!));
  });
  server.post("/api/v1/gst/e-way-bills", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = gstEWayBillSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid e-way bill payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await gstService.createEWayBill(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create e-way bill record.";
      return reply.code(409).send({ message });
    }
  });
}
