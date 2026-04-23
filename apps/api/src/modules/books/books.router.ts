import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  booksOpsQuerySchema,
  bookReconcileSchema,
  bookStatementQuerySchema,
  createBookClosePeriodSchema,
  createBookAccountSchema,
  createLedgerEntrySchema,
  exportBooksQuerySchema
} from "./books.schema";
import { booksService } from "./books.service";

export async function booksRouter(server: FastifyInstance) {
  server.get("/api/v1/books/accounts", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await booksService.listAccounts(request.session!));
  });
  server.get("/api/v1/books/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await booksService.getSummary(request.session!));
  });
  server.get("/api/v1/books/trial-balance", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await booksService.generateTrialBalance(request.session!));
  });
  server.get("/api/v1/books/pnl", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await booksService.generatePnL(request.session!));
  });
  server.get("/api/v1/books/balance-sheet", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await booksService.generateBalanceSheet(request.session!));
  });
  server.get("/api/v1/books/statement", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = bookStatementQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid books statement query.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await booksService.getAccountStatement(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load account statement.";
      return reply.code(message === "Book account not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/books/reconciliation-snapshot", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await booksService.getReconciliationSnapshot(request.session!));
  });
  server.get("/api/v1/books/ledger-overview", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await booksService.getLedgerOverview(request.session!));
  });
  server.get("/api/v1/books/close-periods", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await booksService.listClosePeriods(request.session!));
  });
  server.get("/api/v1/books/control-drilldown", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await booksService.getControlDrilldown(request.session!));
  });
  server.get("/api/v1/books/finance-control", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await booksService.getFinanceControlSnapshot(request.session!));
  });
  server.get("/api/v1/books/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = booksOpsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid books ops query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await booksService.getOpsQueue(request.session!, parsed.data));
  });
  server.get("/api/v1/books/accounts/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await booksService.getAccountReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load books account readiness.";
      return reply.code(message === "Book account not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/books/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportBooksQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid books export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(await booksService.exportReport(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export books report.";
      return reply.code(message === "Book account not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/books/accounts", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createBookAccountSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid account payload.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.code(201).send(await booksService.createAccount(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create book account.";
      return reply.code(message === "Book account code already exists." ? 409 : 400).send({ message });
    }
  });
  server.post("/api/v1/books/entries", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createLedgerEntrySchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid ledger payload.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.code(201).send(await booksService.createEntry(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create ledger entry.";
      return reply.code(message === "Book account not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/books/close-periods", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createBookClosePeriodSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid close period payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await booksService.createClosePeriod(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create close period.";
      return reply.code(message === "Books close period already exists." ? 409 : 400).send({ message });
    }
  });
  server.post("/api/v1/books/close-periods/:id/close", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await booksService.closePeriod(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to close books period.";
      return reply.code(message === "Books close period not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/books/close-periods/:id/reopen", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await booksService.reopenPeriod(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to reopen books period.";
      return reply.code(message === "Books close period not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/books/reconciliation-detail", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = bookReconcileSchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid books reconcile query.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await booksService.getReconciliationDetail(request.session!, parsed.data));
  });
}
