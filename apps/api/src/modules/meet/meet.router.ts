import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  appendTranscriptSchema,
  createMeetRoomSchema,
  exportMeetSuiteQuerySchema,
  endMeetSessionSchema,
  exportMeetRoomQuerySchema,
  generateMeetTokenSchema,
  joinMeetRoomSchema,
  kickParticipantSchema,
  listMeetRoomsQuerySchema,
  meetOpsQuerySchema,
  startMeetSessionSchema,
  startRecordingSchema,
  stopRecordingSchema,
  updateMeetParticipantSchema,
  updateMeetRoomSchema,
  updateWebinarModeSchema
} from "./meet.schema";
import { meetService } from "./meet.service";

export async function meetRouter(server: FastifyInstance) {
  server.get("/api/v1/meet/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = meetOpsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid meet ops query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await meetService.getOpsQueue(request.session!, parsed.data.roomId));
  });

  server.get("/api/v1/meet/summary", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await meetService.getSummary(request.session!));
  });

  server.get("/api/v1/meet/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportMeetSuiteQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid meet suite export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await meetService.exportSuite(request.session!, parsed.data));
  });

  server.get("/api/v1/meet/rooms", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = listMeetRoomsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid meet room query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await meetService.listRooms(request.session!, parsed.data));
  });

  server.get("/api/v1/meet/rooms/:roomId/sessions", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const params = request.params as { roomId: string };
    return reply.send(await meetService.listRoomSessions(request.session!, params.roomId));
  });
  server.get("/api/v1/meet/rooms/:roomId/report", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const params = request.params as { roomId: string };
    return reply.send(await meetService.getRoomReport(request.session!, params.roomId));
  });
  server.get("/api/v1/meet/rooms/:roomId/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const params = request.params as { roomId: string };
    return reply.send(await meetService.getRoomReadiness(request.session!, params.roomId));
  });
  server.get("/api/v1/meet/rooms/:roomId/sessions/:sessionId/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const params = request.params as { roomId: string; sessionId: string };
    return reply.send(await meetService.getSessionReadiness(request.session!, params.roomId, params.sessionId));
  });
  server.get("/api/v1/meet/rooms/:roomId/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportMeetRoomQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid meet export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const params = request.params as { roomId: string };
    const content = await meetService.exportRoom(request.session!, params.roomId, parsed.data.format);
    const extension = parsed.data.format === "json" ? "json" : "txt";
    const contentType = parsed.data.format === "json" ? "application/json; charset=utf-8" : "text/plain; charset=utf-8";
    return reply
      .header("content-type", contentType)
      .header("content-disposition", `attachment; filename="stepup-meet-room.${extension}"`)
      .send(content);
  });

  server.post("/api/v1/meet/rooms", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createMeetRoomSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid meet room payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await meetService.createRoom(request.session!, parsed.data));
  });

  server.patch("/api/v1/meet/rooms/:roomId", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateMeetRoomSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid meet room update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const params = request.params as { roomId: string };
    return reply.send(await meetService.updateRoom(request.session!, params.roomId, parsed.data));
  });
  server.post("/api/v1/meet/rooms/:roomId/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    const params = request.params as { roomId: string };
    return reply.code(201).send(await meetService.duplicateRoom(request.session!, params.roomId));
  });
  server.delete("/api/v1/meet/rooms/:roomId", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    try {
      await meetService.deleteRoom(request.session!, String((request.params as { roomId: string }).roomId));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete meet room.";
      return reply.code(message === "Meeting room not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/meet/rooms/:roomId/sessions", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = startMeetSessionSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid meet session payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const params = request.params as { roomId: string };
    return reply.code(201).send(await meetService.startSession(request.session!, params.roomId, parsed.data));
  });

  server.post("/api/v1/meet/rooms/:roomId/sessions/:sessionId/end", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = endMeetSessionSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid meet session completion payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const params = request.params as { roomId: string; sessionId: string };
    return reply.send(await meetService.endSession(request.session!, params.roomId, params.sessionId, parsed.data));
  });

  server.post("/api/v1/meet/rooms/:roomId/sessions/:sessionId/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const params = request.params as { roomId: string; sessionId: string };
    try {
      return reply.code(201).send(await meetService.duplicateSession(request.session!, params.roomId, params.sessionId));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate meeting session.";
      return reply.code(message === "Meeting session not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/meet/rooms/:roomId/sessions/:sessionId", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const params = request.params as { roomId: string; sessionId: string };
    try {
      await meetService.deleteSession(request.session!, params.roomId, params.sessionId);
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete meeting session.";
      return reply.code(message === "Meeting session not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/meet/rooms/:roomId/join", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = joinMeetRoomSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid meet join payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const params = request.params as { roomId: string };
    return reply.send(await meetService.joinRoom(request.session!, params.roomId, parsed.data));
  });

  server.post("/api/v1/meet/rooms/:roomId/token", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = generateMeetTokenSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid meet token payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const params = request.params as { roomId: string };
    return reply.send(await meetService.generateToken(request.session!, params.roomId, parsed.data));
  });

  server.get("/api/v1/meet/rooms/:roomId/livekit-config", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const params = request.params as { roomId: string };
    try {
      return reply.send(await meetService.getLivekitConfig(request.session!, params.roomId));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load LiveKit config.";
      return reply.code(message === "Meeting room not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/meet/rooms/:roomId/sessions/:sessionId/recordings/start", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = startRecordingSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid recording start payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const params = request.params as { roomId: string; sessionId: string };
    try {
      return reply.code(201).send(await meetService.startRecording(request.session!, params.roomId, params.sessionId, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to start recording.";
      return reply.code(message === "Meeting room not found." ? 404 : message === "Meeting session not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/meet/rooms/:roomId/sessions/:sessionId/recordings/stop", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = stopRecordingSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid recording stop payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const params = request.params as { roomId: string; sessionId: string };
    try {
      return reply.send(await meetService.stopRecording(request.session!, params.roomId, params.sessionId, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to stop recording.";
      return reply.code(message === "Meeting room not found." ? 404 : message === "Meeting session not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/meet/rooms/:roomId/sessions/:sessionId/recordings", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const params = request.params as { roomId: string; sessionId: string };
    try {
      return reply.send(await meetService.listRecordings(request.session!, params.roomId, params.sessionId));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to list recordings.";
      return reply.code(message === "Meeting room not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/meet/rooms/:roomId/sessions/:sessionId/transcripts", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = appendTranscriptSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid transcript payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const params = request.params as { roomId: string; sessionId: string };
    try {
      return reply.code(201).send(await meetService.appendTranscript(request.session!, params.roomId, params.sessionId, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to append transcript.";
      return reply.code(message === "Meeting room not found." ? 404 : message === "Meeting session not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/meet/rooms/:roomId/sessions/:sessionId/transcripts", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const params = request.params as { roomId: string; sessionId: string };
    try {
      return reply.send(await meetService.listTranscripts(request.session!, params.roomId, params.sessionId));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to list transcripts.";
      return reply.code(message === "Meeting room not found." ? 404 : 409).send({ message });
    }
  });

  server.patch("/api/v1/meet/rooms/:roomId/participants/:participantId", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateMeetParticipantSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid meet participant update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const params = request.params as { roomId: string; participantId: string };

    if (parsed.data.screenSharingEnabled !== undefined) {
      return reply.send(
        await meetService.updateScreenShare(request.session!, params.roomId, params.participantId, parsed.data.screenSharingEnabled)
      );
    }

    return reply.send(
      await meetService.updateParticipant(request.session!, params.roomId, params.participantId, parsed.data)
    );
  });

  server.post("/api/v1/meet/rooms/:roomId/participants/:participantId/kick", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = kickParticipantSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid kick payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const params = request.params as { roomId: string; participantId: string };
    try {
      return reply.send(await meetService.kickParticipant(request.session!, params.roomId, params.participantId, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to kick participant.";
      return reply.code(message === "Meeting room not found." ? 404 : message === "Meeting participant not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/meet/rooms/:roomId/participants/:participantId/screen-share", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const params = request.params as { roomId: string; participantId: string };
    try {
      return reply.send(await meetService.getScreenShareState(request.session!, params.roomId, params.participantId));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to get screen share state.";
      return reply.code(message === "Meeting room not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/meet/rooms/:roomId/webinar-mode", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateWebinarModeSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid webinar mode payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const params = request.params as { roomId: string };
    try {
      return reply.send(await meetService.setWebinarMode(request.session!, params.roomId, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to set webinar mode.";
      return reply.code(message === "Meeting room not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/meet/rooms/:roomId/webinar-mode", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const params = request.params as { roomId: string };
    try {
      return reply.send(await meetService.getWebinarMode(request.session!, params.roomId));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to get webinar mode.";
      return reply.code(message === "Meeting room not found." ? 404 : 409).send({ message });
    }
  });
}
