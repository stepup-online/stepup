import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createPayrollRunSchema,
  exportPayrollQuerySchema,
  payrollOpsQuerySchema,
  recordPayrollDisbursementSchema,
  updatePayrollRunStatusSchema
} from "./payroll.schema";
import { payrollService } from "./payroll.service";

export async function payrollRouter(server: FastifyInstance) {
  server.get("/api/v1/payroll/runs", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await payrollService.listPayrollRuns(request.session!));
  });

  server.get("/api/v1/payroll/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await payrollService.getSummary(request.session!));
  });
  server.get("/api/v1/payroll/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportPayrollQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid payroll export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await payrollService.exportData(request.session!, parsed.data));
  });

  server.get("/api/v1/payroll/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = payrollOpsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid payroll ops query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await payrollService.getOpsQueue(request.session!, parsed.data));
  });

  server.get("/api/v1/payroll/runs/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await payrollService.getRunReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load payroll readiness.";
      return reply.code(message === "Payroll run not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/payroll/runs/:id/accounting-summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await payrollService.getRunAccountingSummary(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load payroll accounting summary.";
      return reply.code(message === "Payroll run not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/payroll/runs/:id/statutory-summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await payrollService.getRunStatutorySummary(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load payroll statutory summary.";
      return reply.code(message === "Payroll run not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/payroll/runs", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createPayrollRunSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid payroll run payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await payrollService.createPayrollRun(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create payroll run.";
      return reply.code(message === "Payroll run for this period already exists." ? 409 : 400).send({ message });
    }
  });

  server.put("/api/v1/payroll/runs/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updatePayrollRunStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid payroll status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await payrollService.updatePayrollRunStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update payroll run.";
      return reply.code(message === "Payroll run not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/payroll/runs/:id/disbursement", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = recordPayrollDisbursementSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid payroll disbursement payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await payrollService.recordPayrollDisbursement(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to record payroll disbursement.";
      return reply.code(message === "Payroll run not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/payroll/runs/:id/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      const exported = await payrollService.exportPayrollRun(
        request.session!,
        String((request.params as { id: string }).id)
      );
      reply.header("content-type", "text/csv; charset=utf-8");
      reply.header("content-disposition", `attachment; filename="${exported.fileName}"`);
      return reply.send(exported.csv);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export payroll run.";
      return reply.code(message === "Payroll run not found." ? 404 : 409).send({ message });
    }
  });
}
