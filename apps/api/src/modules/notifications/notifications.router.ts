import type { FastifyInstance } from "fastify";
import { requirePermission, requireSession } from "../../plugins/auth";
import { createNotificationSchema } from "./notifications.schema";
import { notificationsService } from "./notifications.service";

export async function notificationsRouter(server: FastifyInstance) {
  server.get("/api/v1/notifications", async (request, reply) => {
    if (!requirePermission(request, reply, ["notifications.read"])) {
      return;
    }

    const query = (request.query as { status?: string; limit?: string }) ?? {};

    return reply.send(
      await notificationsService.listNotifications(request.session!, {
        status: query.status,
        limit: query.limit ? Number(query.limit) : undefined
      })
    );
  });

  server.post("/api/v1/notifications", async (request, reply) => {
    if (!requirePermission(request, reply, ["notifications.manage"])) {
      return;
    }

    const parsed = createNotificationSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid notification payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply
        .code(201)
        .send(await notificationsService.createNotification(request.session!, parsed.data));
    } catch (error) {
      return reply.code(409).send({
        message: error instanceof Error ? error.message : "Unable to create notification."
      });
    }
  });

  server.post("/api/v1/notifications/:id/read", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await notificationsService.markAsRead(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update notification.";
      return reply.code(message === "Notification not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/notifications/read-all", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await notificationsService.markAllAsRead(request.session!));
  });
}
