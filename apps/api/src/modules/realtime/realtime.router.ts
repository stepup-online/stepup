import type { FastifyInstance } from "fastify";
import { authService } from "../auth/auth.service";
import { getRealtimeStatus, subscribeToTenantEvents } from "../../lib/realtime";

export async function realtimeRouter(server: FastifyInstance) {
  server.get("/api/v1/realtime/status", async () => {
    return getRealtimeStatus();
  });

  server.get("/api/v1/realtime/events", async (request, reply) => {
    const query = (request.query as { token?: string; topics?: string }) ?? {};
    const token = query.token?.trim();

    if (!token) {
      return reply.code(401).send({ message: "Realtime token required." });
    }

    let session;

    try {
      session = await authService.getSessionFromToken(token);
    } catch (error) {
      return reply.code(401).send({
        message: error instanceof Error ? error.message : "Invalid realtime session."
      });
    }

    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no"
    });

    const requestedTopics = query.topics
      ? query.topics.split(",").map((topic) => topic.trim()).filter(Boolean)
      : ["*"];

    const sendEvent = (event: {
      id: string;
      topic: string;
      type: string;
      createdAt: string;
      payload?: Record<string, unknown>;
    }) => {
      reply.raw.write(`id: ${event.id}\n`);
      reply.raw.write(`event: ${event.topic}\n`);
      reply.raw.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    reply.raw.write(`event: ready\n`);
    reply.raw.write(
      `data: ${JSON.stringify({
        tenantId: session.tenant.id,
        topics: requestedTopics,
        createdAt: new Date().toISOString()
      })}\n\n`
    );

    const unsubscribe = subscribeToTenantEvents(session.tenant.id, requestedTopics, sendEvent);

    const heartbeat = setInterval(() => {
      reply.raw.write(`event: ping\n`);
      reply.raw.write(`data: ${JSON.stringify({ ts: new Date().toISOString() })}\n\n`);
    }, 15000);

    request.raw.on("close", () => {
      clearInterval(heartbeat);
      unsubscribe();
      reply.raw.end();
    });

    return reply.hijack();
  });
}
