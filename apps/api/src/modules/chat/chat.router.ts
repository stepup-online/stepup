import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createChatMessageSchema,
  createChatRoomSchema,
  createCommunitySchema,
  chatOpsQueueQuerySchema,
  exportChatRoomQuerySchema,
  exportChatSuiteQuerySchema,
  listChatMessagesQuerySchema,
  listChatRoomsQuerySchema,
  markChatMessageReadSchema,
  moderateChatMemberSchema,
  reactToChatMessageSchema,
  reportChatMessageSchema,
  replyToChatMessageSchema,
  searchChatMessagesQuerySchema,
  updateChatRoomSchema,
  uploadChatPublicKeySchema
} from "./chat.schema";
import { chatService } from "./chat.service";

export async function chatRouter(server: FastifyInstance) {
  server.get("/api/v1/chat/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await chatService.getSummary(request.session!));
  });
  server.get("/api/v1/chat/report", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await chatService.getSuiteReport(request.session!));
  });
  server.get("/api/v1/chat/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = chatOpsQueueQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid chat ops queue query.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await chatService.getOpsQueue(request.session!, parsed.data));
  });
  server.get("/api/v1/chat/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportChatSuiteQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid chat suite export query.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await chatService.exportData(request.session!, parsed.data));
  });
  server.get("/api/v1/chat/rooms", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = listChatRoomsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) return reply.code(400).send({ message: "Invalid chat room query.", errors: parsed.error.flatten().fieldErrors });
    return reply.send(await chatService.listRooms(request.session!, parsed.data));
  });
  server.get("/api/v1/chat/contacts", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await chatService.listContacts(request.session!));
  });
  server.get("/api/v1/chat/communities", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await chatService.listCommunities(request.session!));
  });
  server.post("/api/v1/chat/communities", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createCommunitySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid community payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await chatService.createCommunity(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create community.";
      return reply.code(message === "A community with this slug already exists." ? 409 : 500).send({ message });
    }
  });
  server.get("/api/v1/chat/communities/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await chatService.getCommunity(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load community.";
      return reply.code(message === "Community not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/chat/communities/:id/join", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await chatService.joinCommunity(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to join community.";
      return reply.code(message === "Community not found." ? 404 : message === "You are already a member of this community." ? 409 : 500).send({ message });
    }
  });
  server.post("/api/v1/chat/communities/:id/leave", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await chatService.leaveCommunity(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to leave community.";
      return reply.code(message === "Community not found." ? 404 : message === "You are not a member of this community." ? 403 : 409).send({ message });
    }
  });
  server.get("/api/v1/chat/rooms/:id/messages", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = listChatMessagesQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) return reply.code(400).send({ message: "Invalid chat message query.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await chatService.listMessages(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load messages.";
      return reply.code(message === "Chat room not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/chat/rooms/:id/public-key", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = uploadChatPublicKeySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid public key payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await chatService.uploadPublicKey(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to upload public key.";
      return reply.code(message === "Chat room not found." ? 404 : message === "You are not a member of this chat room." ? 403 : 409).send({ message });
    }
  });
  server.get("/api/v1/chat/rooms/:id/public-key", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await chatService.downloadPublicKey(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to download public key.";
      return reply.code(message === "Chat room not found." ? 404 : message === "You are not a member of this chat room." ? 403 : 409).send({ message });
    }
  });
  server.get("/api/v1/chat/rooms/:id/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportChatRoomQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid chat export query.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      const exported = await chatService.exportRoom(request.session!, String((request.params as { id: string }).id), parsed.data);
      reply.header(
        "content-type",
        parsed.data.format === "json" ? "application/json; charset=utf-8" : "text/plain; charset=utf-8"
      );
      reply.header("content-disposition", `attachment; filename="${exported.filename}"`);
      return reply.send(exported.payload);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export chat room.";
      return reply.code(message === "Chat room not found." ? 404 : message === "You are not a member of this chat room." ? 403 : 409).send({ message });
    }
  });
  server.get("/api/v1/chat/rooms/:id/report", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await chatService.getRoomReport(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load chat room report.";
      return reply.code(message === "Chat room not found." ? 404 : message === "You are not a member of this chat room." ? 403 : 409).send({ message });
    }
  });
  server.post("/api/v1/chat/rooms", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createChatRoomSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid chat room payload.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.code(201).send(await chatService.createRoom(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create chat room.";
      return reply.code(message === "One or more chat members do not belong to this tenant." ? 409 : 500).send({ message });
    }
  });
  server.patch("/api/v1/chat/rooms/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateChatRoomSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid chat room update.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await chatService.updateRoom(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update chat room.";
      return reply.code(message === "Chat room not found." ? 404 : message === "You are not a member of this chat room." ? 403 : 409).send({ message });
    }
  });
  server.post("/api/v1/chat/rooms/:id/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.code(201).send(await chatService.duplicateRoom(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate chat room.";
      return reply.code(message === "Chat room not found." ? 404 : message === "You are not a member of this chat room." ? 403 : 409).send({ message });
    }
  });
  server.delete("/api/v1/chat/rooms/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      await chatService.deleteRoom(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete chat room.";
      return reply.code(message === "Chat room not found." ? 404 : message === "You are not a member of this chat room." ? 403 : 409).send({ message });
    }
  });
  server.post("/api/v1/chat/rooms/:id/leave", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await chatService.leaveRoom(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to leave chat room.";
      return reply.code(message === "Chat room not found." ? 404 : message === "You are not a member of this chat room." ? 403 : 409).send({ message });
    }
  });
  server.post("/api/v1/chat/messages", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createChatMessageSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid chat message payload.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.code(201).send(await chatService.createMessage(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create message.";
      return reply.code(message === "Chat room not found." ? 404 : message === "You are not a member of this chat room." ? 403 : 409).send({ message });
    }
  });
  server.post("/api/v1/chat/messages/read", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = markChatMessageReadSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid read receipt payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await chatService.markMessageRead(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to mark message as read.";
      return reply.code(message === "Chat message not found." ? 404 : message === "You are not a member of this chat room." ? 403 : 409).send({ message });
    }
  });
  server.post("/api/v1/chat/messages/react", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = reactToChatMessageSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid chat reaction payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await chatService.reactToMessage(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update reaction.";
      return reply.code(message === "Chat message not found." ? 404 : message === "You are not a member of this chat room." ? 403 : 409).send({ message });
    }
  });
  server.post("/api/v1/chat/messages/reply", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = replyToChatMessageSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid reply payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await chatService.replyToMessage(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to send reply.";
      return reply.code(message === "Chat room not found." || message === "Parent message not found." ? 404 : message === "You are not a member of this chat room." ? 403 : 409).send({ message });
    }
  });
  server.get("/api/v1/chat/messages/search", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = searchChatMessagesQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid search query.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await chatService.searchMessages(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to search messages.";
      return reply.code(message === "Chat room not found." ? 404 : message === "You are not a member of this chat room." ? 403 : 409).send({ message });
    }
  });
  server.post("/api/v1/chat/rooms/:id/moderate", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = moderateChatMemberSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid moderation payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await chatService.moderateMember(request.session!, { ...parsed.data, roomId: String((request.params as { id: string }).id) }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to moderate member.";
      return reply.code(message === "Chat room not found." ? 404 : message === "You are not a member of this chat room." || message === "Target user is not a member of this chat room." ? 403 : 409).send({ message });
    }
  });
  server.post("/api/v1/chat/messages/:id/report", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = reportChatMessageSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid report payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await chatService.reportMessage(request.session!, { ...parsed.data, messageId: String((request.params as { id: string }).id) }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to report message.";
      return reply.code(message === "Chat message not found." ? 404 : message === "You are not a member of this chat room." ? 403 : 409).send({ message });
    }
  });
}
