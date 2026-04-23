import { DeskChannel, DeskTicketStatus, UserRole } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { requireRole, requireSession } from "../../plugins/auth";
import {
  applyDeskAssignmentBatchSchema,
  accessPublicTicketSchema,
  assignmentQueueQuerySchema,
  applyDeskMacroSchema,
  createPublicTicketCommentSchema,
  createTicketCommentSchema,
  createTicketSchema,
  deskAutomationSweepPreviewQuerySchema,
  exportDeskAutomationPolicyHistoryQuerySchema,
  exportDeskAutomationSweepHistoryQuerySchema,
  updateDeskAutomationPolicySchema,
  exportDeskQuerySchema,
  exportFollowUpQueueQuerySchema,
  executeDeskFollowUpBatchSchema,
  followUpQueueQuerySchema,
  prepareDeskFollowUpSchema,
  replyToOriginMailSchema,
  resolveLinkedSupportSchema,
  runDeskAutomationSweepSchema,
  shareArticleFromTicketSchema,
  createWorkOrderFromTicketSchema,
  sendTicketUpdateSchema,
  submitPublicCsatSchema,
  updateDeskRoutingPolicySchema,
  updateTicketSchema,
  createDeskInboxSchema,
  exportDeskCsatQuerySchema,
  runDeskAutomationBatchSchema,
  getDeskTicketTrailSchema
} from "./desk.schema";
import { deskService } from "./desk.service";

const deskTicketStatuses = new Set<DeskTicketStatus>(Object.values(DeskTicketStatus));
const deskChannels = new Set<DeskChannel>(Object.values(DeskChannel));

export async function deskRouter(server: FastifyInstance) {
  server.get("/api/v1/desk/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportDeskQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid desk export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await deskService.exportData(request.session!, parsed.data));
  });

  server.post("/api/v1/desk/public/tickets/:token/access", async (request, reply) => {
    const parsed = accessPublicTicketSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid public ticket access payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await deskService.accessPublicTicket(
          String((request.params as { token: string }).token),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load support ticket.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/desk/public/tickets/:token/comments", async (request, reply) => {
    const parsed = createPublicTicketCommentSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid public comment payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await deskService.addPublicComment(
          String((request.params as { token: string }).token),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to add public reply.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/desk/public/tickets/:id/csat", async (request, reply) => {
    try {
      return reply.send(
        await deskService.getPublicCsatTicket(String((request.params as { id: string }).id))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load CSAT ticket.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/desk/public/tickets/:id/csat", async (request, reply) => {
    const parsed = submitPublicCsatSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid CSAT payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await deskService.submitPublicCsat(
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to submit CSAT.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/desk/tickets", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const query = request.query as {
      status?: string;
      inbox?: string;
      channel?: string;
      q?: string;
    };

    return reply.send(
      await deskService.listTickets(request.session!, {
        status: query.status && deskTicketStatuses.has(query.status as DeskTicketStatus)
          ? (query.status as DeskTicketStatus)
          : undefined,
        inbox: query.inbox,
        channel: query.channel && deskChannels.has(query.channel as DeskChannel)
          ? (query.channel as DeskChannel)
          : undefined,
        query: query.q
      })
    );
  });

  server.get("/api/v1/desk/analytics", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    return reply.send(await deskService.getAnalytics(request.session!));
  });
  server.get("/api/v1/desk/sla-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await deskService.getSlaQueue(request.session!));
  });

  server.get("/api/v1/desk/assignment-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = assignmentQueueQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid assignment queue query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await deskService.getAssignmentQueue(request.session!, parsed.data));
  });

  server.post("/api/v1/desk/assignment-actions/apply-batch", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = applyDeskAssignmentBatchSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid assignment batch payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await deskService.applyAssignmentBatch(request.session!, parsed.data));
  });

  server.post("/api/v1/desk/automation-sweep", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = runDeskAutomationSweepSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid desk automation sweep payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await deskService.runAutomationSweep(request.session!, parsed.data));
  });

  server.post("/api/v1/desk/automation-sweep/run-policy", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await deskService.runAutomationSweepWithPolicy(request.session!));
  });

  server.get("/api/v1/desk/automation-sweep/preview", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = deskAutomationSweepPreviewQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid desk automation sweep preview query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await deskService.getAutomationSweepPreview(request.session!, parsed.data));
  });

  server.get("/api/v1/desk/automation-sweep/preview-policy", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await deskService.getAutomationSweepPreviewWithPolicy(request.session!));
  });

  server.get("/api/v1/desk/automation-sweep/history", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await deskService.getAutomationSweepHistory(request.session!));
  });

  server.get("/api/v1/desk/automation-sweep/history/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportDeskAutomationSweepHistoryQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid automation sweep history export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await deskService.exportAutomationSweepHistory(request.session!, parsed.data));
  });

  server.post("/api/v1/desk/automation-sweep/history/:id/rerun", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await deskService.rerunAutomationSweepHistory(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to rerun automation sweep history.";
      return reply.code(message === "Automation sweep history not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/desk/follow-up-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = followUpQueueQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid follow-up queue query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await deskService.getFollowUpQueue(request.session!, parsed.data));
  });

  server.get("/api/v1/desk/follow-up-queue/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportFollowUpQueueQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid follow-up queue export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await deskService.exportFollowUpQueue(request.session!, parsed.data));
  });

  server.post("/api/v1/desk/tickets/:id/follow-up-actions/prepare", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = prepareDeskFollowUpSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid follow-up preparation payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await deskService.prepareFollowUpAction(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to prepare follow-up action.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/desk/tickets/:id/follow-up-actions/execute", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = prepareDeskFollowUpSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid follow-up execution payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await deskService.executeFollowUpAction(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to execute follow-up action.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/desk/follow-up-actions/execute-batch", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = executeDeskFollowUpBatchSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid follow-up batch payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await deskService.executeFollowUpBatch(request.session!, parsed.data));
  });

  server.post("/api/v1/desk/follow-up-actions/prepare-batch", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = executeDeskFollowUpBatchSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid follow-up batch preparation payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await deskService.prepareFollowUpBatch(request.session!, parsed.data));
  });

  server.get("/api/v1/desk/routing-policy", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await deskService.getRoutingPolicy(request.session!));
  });

  server.put("/api/v1/desk/routing-policy", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = updateDeskRoutingPolicySchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid desk routing policy payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await deskService.updateRoutingPolicy(request.session!, parsed.data));
  });

  server.get("/api/v1/desk/automation-policy", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await deskService.getAutomationPolicy(request.session!));
  });

  server.get("/api/v1/desk/automation-policy/history", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await deskService.getAutomationPolicyHistory(request.session!));
  });

  server.get("/api/v1/desk/automation-policy/history/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportDeskAutomationPolicyHistoryQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid automation policy history export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await deskService.exportAutomationPolicyHistory(request.session!, parsed.data));
  });

  server.put("/api/v1/desk/automation-policy", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = updateDeskAutomationPolicySchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid desk automation policy payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await deskService.updateAutomationPolicy(request.session!, parsed.data));
  });

  server.post("/api/v1/desk/automation-policy/promote-history/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    try {
      return reply.send(
        await deskService.promoteAutomationPolicyFromHistory(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to promote automation history into policy.";
      return reply.code(message === "Automation sweep history not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/desk/automation-policy/history/:id/restore", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    try {
      return reply.send(
        await deskService.restoreAutomationPolicyHistory(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to restore automation policy history.";
      return reply.code(message === "Automation policy history not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/desk/automation-policy/history/:id/preview", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await deskService.getAutomationSweepPreviewForPolicyHistory(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to preview automation policy history.";
      return reply.code(message === "Automation policy history not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/desk/automation-policy/reset", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    return reply.send(await deskService.resetAutomationPolicy(request.session!));
  });

  server.get("/api/v1/desk/tickets/:id/timeline", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await deskService.getTicketTimeline(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load ticket timeline.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/desk/tickets/:id/routing-recommendation", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await deskService.getRoutingRecommendation(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load ticket routing recommendation.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/desk/tickets/:id/reply-draft", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const query = request.query as { mode?: string };
    const mode =
      query.mode === "DETAIL" || query.mode === "PORTAL" || query.mode === "SUMMARY"
        ? query.mode
        : "SUMMARY";

    try {
      return reply.send(
        await deskService.buildReplyDraft(
          request.session!,
          String((request.params as { id: string }).id),
          mode
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to build ticket reply draft.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/desk/tickets/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await deskService.getTicketReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load ticket readiness.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/desk/tickets", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createTicketSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid ticket payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await deskService.createTicket(request.session!, parsed.data));
  });

  server.put("/api/v1/desk/tickets/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = updateTicketSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid ticket update.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await deskService.updateTicket(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update ticket.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/desk/tickets/:id/claim", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await deskService.claimTicket(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to claim ticket.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/desk/tickets/:id/escalate-sla", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await deskService.escalateSla(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to escalate ticket SLA.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/desk/tickets/:id/resolve-linked-support", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = resolveLinkedSupportSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid linked support resolution payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await deskService.resolveLinkedSupportPairFromTicket(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to resolve linked support.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/desk/tickets/:id/comments", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createTicketCommentSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid comment payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await deskService.addComment(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to comment on ticket.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/desk/tickets/:id/send-update", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = sendTicketUpdateSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid support update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await deskService.sendTicketUpdate(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to send support update.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/desk/tickets/:id/reply-origin-mail", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = replyToOriginMailSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid origin mail reply payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await deskService.replyToOriginMailThread(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to reply into origin mail thread.";
      return reply.code(
        message === "Ticket not found."
          ? 404
          : message === "This ticket does not come from a mail thread." ||
              message === "Origin mail thread metadata is incomplete." ||
              message === "Origin mail account not found." ||
              message === "Origin mail account cannot send mail."
            ? 409
            : 400
      ).send({ message });
    }
  });

  server.post("/api/v1/desk/tickets/:id/macros/apply", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = applyDeskMacroSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid desk macro payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await deskService.applyMacro(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to apply desk macro.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/desk/tickets/:id/work-orders", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = createWorkOrderFromTicketSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid work order payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await deskService.createWorkOrderFromTicket(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create work order.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/desk/tickets/:id/share-article", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = shareArticleFromTicketSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid article share payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await deskService.logArticleShare(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to record article share.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/desk/tickets/:id/create-knowledge-draft", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.code(201).send(
        await deskService.createKnowledgeDraftFromTicket(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create knowledge draft.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/desk/inboxes", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    return reply.send(await deskService.listInboxes(request.session!));
  });

  server.post("/api/v1/desk/inboxes", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    const parsed = createDeskInboxSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid desk inbox payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.code(201).send(await deskService.createInbox(request.session!, parsed.data));
  });

  server.get("/api/v1/desk/csat/summary", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    return reply.send(await deskService.getCsatSummary(request.session!));
  });

  server.get("/api/v1/desk/csat/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    const parsed = exportDeskCsatQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid CSAT export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await deskService.exportCsat(request.session!, parsed.data));
  });

  server.get("/api/v1/desk/tickets/:id/trail", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    const parsed = getDeskTicketTrailSchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid trail query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await deskService.getTicketTrail(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load ticket trail.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/desk/tickets/:id/field-service", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    try {
      return reply.send(
        await deskService.getFieldServiceStatus(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load field service status.";
      return reply.code(message === "Ticket not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/desk/automation/batch", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    const parsed = runDeskAutomationBatchSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid automation batch payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await deskService.runAutomationBatch(request.session!, parsed.data));
  });
}
