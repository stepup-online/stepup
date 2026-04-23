import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  bankReconOpsQuerySchema,
  bankReconReviewSweepSchema,
  createBankAccountSchema,
  createStatementImportSchema,
  exportBankReconQuerySchema,
  matchStatementLineSchema,
  updateStatementLineStatusSchema
} from "./bank-recon.schema";
import { bankReconService } from "./bank-recon.service";

export async function bankReconRouter(server: FastifyInstance) {
  server.get("/api/v1/bank-recon/accounts", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await bankReconService.listAccounts(request.session!));
  });

  server.get("/api/v1/bank-recon/imports", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await bankReconService.listImports(request.session!));
  });

  server.get("/api/v1/bank-recon/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await bankReconService.getSummary(request.session!));
  });

  server.get("/api/v1/bank-recon/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = bankReconOpsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid bank reconciliation ops query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await bankReconService.getOpsQueue(request.session!, parsed.data));
  });

  server.get("/api/v1/bank-recon/exception-drilldown", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await bankReconService.getExceptionDrilldown(request.session!));
  });

  server.post("/api/v1/bank-recon/review-sweep", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = bankReconReviewSweepSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid bank reconciliation review sweep payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await bankReconService.runReviewSweep(request.session!, parsed.data));
  });

  server.get("/api/v1/bank-recon/imports/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await bankReconService.getImportReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to load bank reconciliation readiness.";
      return reply.code(message === "Bank statement import not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/bank-recon/imports/:id/accounting-summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await bankReconService.getImportAccountingSummary(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to load bank reconciliation accounting summary.";
      return reply.code(message === "Bank statement import not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/bank-recon/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportBankReconQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid bank reconciliation export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const body = await bankReconService.exportData(request.session!, parsed.data);
    return reply
      .header("content-type", parsed.data.format === "json" ? "application/json; charset=utf-8" : "text/csv; charset=utf-8")
      .header("content-disposition", `attachment; filename="stepup-bank-recon.${parsed.data.format}"`)
      .send(body);
  });

  server.post("/api/v1/bank-recon/accounts", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createBankAccountSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid bank account payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.code(201).send(await bankReconService.createAccount(request.session!, parsed.data));
  });

  server.post("/api/v1/bank-recon/imports", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createStatementImportSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid bank statement import payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await bankReconService.createImport(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to import bank statement.";
      return reply.code(message === "Bank account not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/bank-recon/imports/:id/auto-match", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await bankReconService.autoMatchImport(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to auto-match bank import.";
      return reply.code(message === "Bank statement import not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/bank-recon/lines/:id/match", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = matchStatementLineSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid bank statement match payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await bankReconService.matchLine(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to match bank statement line.";
      return reply.code(
        [
          "Bank statement line not found.",
          "Books entry not found.",
          "Invoice not found.",
          "Purchase order not found."
        ].includes(message)
          ? 404
          : 409
      ).send({ message });
    }
  });

  server.put("/api/v1/bank-recon/lines/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateStatementLineStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid bank statement status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await bankReconService.updateLineStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update bank statement line.";
      return reply.code(message === "Bank statement line not found." ? 404 : 409).send({ message });
    }
  });
}
