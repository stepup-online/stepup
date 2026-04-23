import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createMailThreadDeskTicketSchema,
  createMailAccountSchema,
  createMailMessageSchema,
  createMailRuleSchema,
  createMailTemplateSchema,
  listMailRulesQuerySchema,
  listMailMessagesQuerySchema,
  listMailThreadsQuerySchema,
  mailFollowUpQueueQuerySchema,
  mailExportQuerySchema,
  mailSuiteExportQuerySchema,
  runMailRulesSchema,
  updateMailAccountSchema,
  updateMailMessageSchema,
  updateMailRuleSchema,
  updateMailTemplateSchema
} from "./mail.schema";
import { mailService } from "./mail.service";

export async function mailRouter(server: FastifyInstance) {
  server.get("/api/v1/mail/accounts", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await mailService.listAccounts(request.session!));
  });
  server.get("/api/v1/mail/accounts/:id/report", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await mailService.getAccountReport(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load mail account report.";
      return reply.code(message === "Mail account not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/mail/accounts/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await mailService.getAccountReadiness(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load mail account readiness.";
      return reply.code(message === "Mail account not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/mail/accounts/:id/sync", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await mailService.syncAccount(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to sync mail account.";
      return reply.code(message === "Mail account not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/mail/accounts/:id/dispatch-due", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await mailService.dispatchDueMail(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to dispatch due mail.";
      return reply.code(message === "Mail account not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/mail/accounts/:id/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = mailExportQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid mail export query.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      const content = await mailService.exportAccount(request.session!, String((request.params as { id: string }).id), parsed.data.format);
      const extension = parsed.data.format === "json" ? "json" : parsed.data.format === "html" ? "html" : "txt";
      const contentType =
        parsed.data.format === "json" ? "application/json" : parsed.data.format === "html" ? "text/html; charset=utf-8" : "text/plain; charset=utf-8";
      return reply
        .header("content-type", contentType)
        .header("content-disposition", `attachment; filename="mail-account.${extension}"`)
        .send(content);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export mail account.";
      return reply.code(message === "Mail account not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/mail/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const query = request.query as { accountId?: string };
    try {
      return reply.send(await mailService.getSummary(request.session!, query));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load mail summary.";
      return reply.code(message === "Mail account not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/mail/report", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await mailService.getSuiteReport(request.session!));
  });
  server.get("/api/v1/mail/follow-up-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = mailFollowUpQueueQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid mail follow-up queue query.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await mailService.getFollowUpQueue(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load mail follow-up queue.";
      return reply.code(message === "Mail account not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/mail/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = mailSuiteExportQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid mail suite export query.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await mailService.exportData(request.session!, parsed.data));
  });
  server.get("/api/v1/mail/messages", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = listMailMessagesQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid mail message query.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await mailService.listMessages(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load mail messages.";
      return reply.code(message === "Mail account not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/mail/threads", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = listMailThreadsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid mail thread query.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await mailService.listThreads(request.session!, parsed.data));
  });
  server.get("/api/v1/mail/threads/:threadId", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await mailService.getThread(request.session!, String((request.params as { threadId: string }).threadId)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load mail thread.";
      return reply.code(message === "Mail thread not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/mail/threads/:threadId/report", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await mailService.getThreadReport(request.session!, String((request.params as { threadId: string }).threadId)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load mail thread report.";
      return reply.code(message === "Mail thread not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/mail/threads/:threadId/knowledge-suggestions", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await mailService.getThreadKnowledgeSuggestions(request.session!, String((request.params as { threadId: string }).threadId)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load thread knowledge suggestions.";
      return reply.code(message === "Mail thread not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/mail/threads/:threadId/reply-assist", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await mailService.getThreadReplyAssist(request.session!, String((request.params as { threadId: string }).threadId)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to build thread reply assist.";
      return reply.code(message === "Mail thread not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/mail/threads/:threadId/create-desk-ticket", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createMailThreadDeskTicketSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid desk ticket creation payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(
        await mailService.createDeskTicketFromThread(
          request.session!,
          String((request.params as { threadId: string }).threadId),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create desk ticket from mail thread.";
      return reply.code(message === "Mail thread not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/mail/threads/:threadId/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = mailExportQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid mail export query.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      const content = await mailService.exportThread(
        request.session!,
        String((request.params as { threadId: string }).threadId),
        parsed.data.format
      );
      const extension = parsed.data.format === "json" ? "json" : parsed.data.format === "html" ? "html" : "txt";
      const contentType =
        parsed.data.format === "json" ? "application/json" : parsed.data.format === "html" ? "text/html; charset=utf-8" : "text/plain; charset=utf-8";
      return reply
        .header("content-type", contentType)
        .header("content-disposition", `attachment; filename="mail-thread.${extension}"`)
        .send(content);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export mail thread.";
      return reply.code(message === "Mail thread not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/mail/threads/:threadId/mark-read", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await mailService.markThreadRead(request.session!, String((request.params as { threadId: string }).threadId)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to mark mail thread as read.";
      return reply.code(message === "Mail thread not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/mail/templates", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await mailService.listTemplates(request.session!));
  });
  server.get("/api/v1/mail/rules", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = listMailRulesQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid mail rule query.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await mailService.listRules(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load mail rules.";
      return reply.code(message === "Mail account not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/mail/rules", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createMailRuleSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid mail rule payload.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.code(201).send(await mailService.createRule(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create mail rule.";
      return reply.code(message === "Mail account not found." ? 404 : 409).send({ message });
    }
  });
  server.patch("/api/v1/mail/rules/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateMailRuleSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid mail rule update.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await mailService.updateRule(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update mail rule.";
      return reply.code(message === "Mail rule not found." || message === "Mail account not found." ? 404 : 409).send({ message });
    }
  });
  server.delete("/api/v1/mail/rules/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      await mailService.deleteRule(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete mail rule.";
      return reply.code(message === "Mail rule not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/mail/rules/run", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = runMailRulesSchema.safeParse(request.body ?? {});
    if (!parsed.success) return reply.code(400).send({ message: "Invalid mail rule run payload.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await mailService.runRules(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to run mail rules.";
      return reply.code(message === "Mail account not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/mail/accounts", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createMailAccountSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid mail account payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await mailService.createAccount(request.session!, parsed.data));
  });
  server.patch("/api/v1/mail/accounts/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateMailAccountSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid mail account update.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await mailService.updateAccount(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update mail account.";
      return reply.code(message === "Mail account not found." ? 404 : 409).send({ message });
    }
  });
  server.delete("/api/v1/mail/accounts/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      await mailService.deleteAccount(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete mail account.";
      return reply.code(message === "Mail account not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/mail/templates", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createMailTemplateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid mail template payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await mailService.createTemplate(request.session!, parsed.data));
  });
  server.patch("/api/v1/mail/templates/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateMailTemplateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid mail template update.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await mailService.updateTemplate(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update mail template.";
      return reply.code(message === "Mail template not found." ? 404 : 409).send({ message });
    }
  });
  server.delete("/api/v1/mail/templates/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      await mailService.deleteTemplate(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete mail template.";
      return reply.code(message === "Mail template not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/mail/templates/:id/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.code(201).send(await mailService.duplicateTemplate(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate mail template.";
      return reply.code(message === "Mail template not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/mail/messages", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createMailMessageSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid mail message payload.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.code(201).send(await mailService.createMessage(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create mail message.";
      return reply.code(message === "Mail account not found." || message === "Mail template not found." ? 404 : 409).send({ message });
    }
  });
  server.patch("/api/v1/mail/messages/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateMailMessageSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid mail message update.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await mailService.updateMessage(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update mail message.";
      return reply.code(message === "Mail message not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/mail/messages/:id/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = mailExportQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid mail export query.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      const content = await mailService.exportMessage(
        request.session!,
        String((request.params as { id: string }).id),
        parsed.data.format
      );
      const extension = parsed.data.format === "json" ? "json" : parsed.data.format === "html" ? "html" : "txt";
      const contentType =
        parsed.data.format === "json" ? "application/json" : parsed.data.format === "html" ? "text/html; charset=utf-8" : "text/plain; charset=utf-8";
      return reply
        .header("content-type", contentType)
        .header("content-disposition", `attachment; filename="mail-message.${extension}"`)
        .send(content);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export mail message.";
      return reply.code(message === "Mail message not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/mail/messages/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await mailService.getMessageReadiness(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load mail message readiness.";
      return reply.code(message === "Mail message not found." ? 404 : 409).send({ message });
    }
  });
}
