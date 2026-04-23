import { UserRole } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { requireRole, requireSession } from "../../plugins/auth";
import {
  applyLiveChatBotActionSchema,
  createConversationSchema,
  createInboxSchema,
  escalateConversationSchema,
  exportLiveChatQuerySchema,
  liveChatOpsQueueQuerySchema,
  publicEscalateConversationSchema,
  publicConversationAccessSchema,
  publicRecommendationSchema,
  resolveLinkedSupportSchema,
  shareArticleFromConversationSchema,
  sendLiveChatMessageSchema,
  sendPublicLiveChatMessageSchema,
  updateInboxSchema,
  updateConversationSchema
} from "./live-chat.schema";
import { liveChatService } from "./live-chat.service";

export async function liveChatRouter(server: FastifyInstance) {
  server.get("/api/v1/live-chat/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportLiveChatQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid live chat export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await liveChatService.exportData(request.session!, parsed.data));
  });

  server.get("/api/v1/live-chat/public/widget", async (request, reply) => {
    const query = request.query as { tenant?: string };
    try {
      return reply.send(await liveChatService.getPublicWidgetConfig(query.tenant));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load live chat widget config.";
      return reply.code(message === "Tenant not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/live-chat/public/conversations", async (request, reply) => {
    const query = request.query as { tenant?: string };
    const parsed = createConversationSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid public conversation payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await liveChatService.createPublicConversation(query.tenant, parsed.data)
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to start public conversation.";
      return reply.code(message === "Tenant not found." || message === "Inbox not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/live-chat/public/conversations/:id", async (request, reply) => {
    const query = publicConversationAccessSchema.safeParse(request.query);
    if (!query.success) {
      return reply.code(400).send({
        message: "A public conversation token is required.",
        errors: query.error.flatten().fieldErrors
      });
    }

    const tenant = (request.query as { tenant?: string }).tenant;

    try {
      return reply.send(
        await liveChatService.getPublicConversation(
          tenant,
          String((request.params as { id: string }).id),
          query.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load public conversation.";
      return reply.code(message === "Tenant not found." || message === "Conversation not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/live-chat/public/conversations/:id/messages", async (request, reply) => {
    const parsed = sendPublicLiveChatMessageSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid public live chat message.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const tenant = (request.query as { tenant?: string }).tenant;

    try {
      return reply.code(201).send(
        await liveChatService.sendPublicMessage(
          tenant,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to send public live chat message.";
      return reply.code(message === "Tenant not found." || message === "Conversation not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/live-chat/public/conversations/:id/escalate", async (request, reply) => {
    const parsed = publicEscalateConversationSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid public escalation payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const tenant = (request.query as { tenant?: string }).tenant;

    try {
      return reply.code(201).send(
        await liveChatService.escalatePublicConversationUsingRecommendation(
          tenant,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to escalate public conversation.";
      return reply.code(message === "Tenant not found." || message === "Conversation not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/live-chat/public/recommendations", async (request, reply) => {
    const parsed = publicRecommendationSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid public recommendation payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const tenant = (request.query as { tenant?: string }).tenant;

    try {
      return reply.send(await liveChatService.getPublicRecommendations(tenant, parsed.data));
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to build public live chat recommendation.";
      return reply
        .code(
          message === "Tenant not found." ||
            message === "Tenant is required." ||
            message === "Inbox not found." ||
            message === "Conversation not found."
            ? 404
            : 409
        )
        .send({ message });
    }
  });

  server.get("/api/v1/live-chat/overview", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await liveChatService.listOverview(request.session!));
  });

  server.get("/api/v1/live-chat/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = liveChatOpsQueueQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid live chat ops queue query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await liveChatService.getOpsQueue(request.session!, parsed.data));
  });

  server.get("/api/v1/live-chat/conversations/:id/timeline", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await liveChatService.getConversationTimeline(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load conversation timeline.";
      return reply.code(message === "Conversation not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/live-chat/conversations/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await liveChatService.getConversationReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load conversation readiness.";
      return reply.code(message === "Conversation not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/live-chat/conversations/:id/suggestions", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await liveChatService.getSuggestedArticles(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load live chat suggestions.";
      return reply.code(message === "Conversation not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/live-chat/conversations/:id/reply-draft", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const query = request.query as { mode?: string };
    const mode =
      query.mode === "DETAIL" || query.mode === "HANDOFF" || query.mode === "SUMMARY"
        ? query.mode
        : "SUMMARY";

    try {
      return reply.send(
        await liveChatService.buildReplyDraft(
          request.session!,
          String((request.params as { id: string }).id),
          mode
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to build live chat reply draft.";
      return reply.code(message === "Conversation not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/live-chat/conversations/:id/desk-routing", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await liveChatService.getDeskRoutingRecommendation(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load desk routing recommendation.";
      return reply.code(message === "Conversation not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/live-chat/conversations/:id/bot-actions", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await liveChatService.getBotActions(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load bot actions.";
      return reply.code(message === "Conversation not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/live-chat/conversations/:id/bot-actions/apply", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = applyLiveChatBotActionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid bot action payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await liveChatService.applyBotAction(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to apply bot action.";
      return reply.code(message === "Conversation not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/live-chat/conversations/:id/execute-recommendation", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await (liveChatService as any).executeRecommendedNextStep(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to execute live chat recommendation.";
      return reply.code(message === "Conversation not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/live-chat/inboxes", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = createInboxSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid live chat inbox payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await liveChatService.createInbox(request.session!, parsed.data));
  });

  server.patch("/api/v1/live-chat/inboxes/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = updateInboxSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid live chat inbox update.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await liveChatService.updateInbox(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update inbox.";
      return reply.code(message === "Inbox not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/live-chat/conversations", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createConversationSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid conversation payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(await liveChatService.createConversation(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to start conversation.";
      return reply.code(message === "Inbox not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/live-chat/conversations/:id/messages", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = sendLiveChatMessageSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid live chat message.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await liveChatService.sendMessage(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to send message.";
      return reply.code(message === "Conversation not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/live-chat/conversations/:id/claim", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await liveChatService.claimConversation(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to claim conversation.";
      return reply.code(message === "Conversation not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/live-chat/conversations/:id/release", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await liveChatService.releaseConversation(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to release conversation.";
      return reply.code(message === "Conversation not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/live-chat/conversations/:id/resolve-linked-ticket", async (request, reply) => {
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
        await liveChatService.resolveLinkedSupportPair(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to resolve linked ticket.";
      return reply.code(message === "Conversation not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/live-chat/conversations/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = updateConversationSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid live chat update.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await liveChatService.updateConversation(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update conversation.";
      return reply.code(message === "Conversation not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/live-chat/conversations/:id/escalate", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = escalateConversationSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid escalation payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await liveChatService.escalateConversationToTicket(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to escalate conversation.";
      return reply.code(message === "Conversation not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/live-chat/conversations/:id/escalate-recommended", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    try {
      return reply.code(201).send(
        await liveChatService.escalateConversationUsingRecommendation(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to escalate conversation with recommendation.";
      return reply.code(message === "Conversation not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/live-chat/conversations/:id/share-article", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = shareArticleFromConversationSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid knowledge handoff payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await liveChatService.logArticleShare(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to record knowledge handoff.";
      return reply.code(message === "Conversation not found." ? 404 : 409).send({ message });
    }
  });
}
