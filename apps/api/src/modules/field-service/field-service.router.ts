import { UserRole } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { requireRole, requireSession } from "../../plugins/auth";
import {
  completeWorkOrderSchema,
  confirmPublicWorkOrderSchema,
  createWorkOrderCheckpointSchema,
  createWorkOrderSchema,
  exportFieldServiceQuerySchema,
  sendWorkOrderUpdateSchema,
  submitPublicWorkOrderNoteSchema,
  updateWorkOrderSchema
} from "./field-service.schema";
import { fieldServiceService } from "./field-service.service";

export async function fieldServiceRouter(server: FastifyInstance) {
  server.get("/api/v1/field-service/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportFieldServiceQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid field service export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await fieldServiceService.exportData(request.session!, parsed.data));
  });

  server.get("/api/v1/field-service/public/work-orders/:token", async (request, reply) => {
    try {
      return reply.send(
        await fieldServiceService.getPublicWorkOrder(
          String((request.params as { token: string }).token)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load work order.";
      return reply.code(message === "Work order not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/field-service/public/work-orders/:token/contact", async (request, reply) => {
    const parsed = submitPublicWorkOrderNoteSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid public work order note payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await fieldServiceService.submitPublicWorkOrderNote(
          String((request.params as { token: string }).token),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to send work order note.";
      return reply.code(message === "Work order not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/field-service/public/work-orders/:token/confirm", async (request, reply) => {
    const parsed = confirmPublicWorkOrderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid public work order confirmation payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await fieldServiceService.confirmPublicWorkOrder(
          String((request.params as { token: string }).token),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to confirm work order.";
      return reply.code(message === "Work order not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/field-service/work-orders", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await fieldServiceService.listWorkOrders(request.session!));
  });

  server.get("/api/v1/field-service/work-orders/:id/timeline", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await fieldServiceService.getWorkOrderTimeline(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load work order timeline.";
      return reply.code(message === "Work order not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/field-service/routes/plan", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await fieldServiceService.getRoutePlan(request.session!));
  });

  server.post("/api/v1/field-service/work-orders", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = createWorkOrderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid work order payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await fieldServiceService.createWorkOrder(request.session!, parsed.data));
  });

  server.put("/api/v1/field-service/work-orders/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = updateWorkOrderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid work order update.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await fieldServiceService.updateWorkOrder(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update work order.";
      return reply.code(message === "Work order not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/field-service/work-orders/:id/send-update", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = sendWorkOrderUpdateSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid customer update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await fieldServiceService.sendCustomerUpdate(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to send customer update.";
      return reply.code(message === "Work order not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/field-service/work-orders/:id/checkpoints", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createWorkOrderCheckpointSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid work order checkpoint payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await fieldServiceService.createCheckpoint(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to record checkpoint.";
      return reply.code(message === "Work order not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/field-service/work-orders/:id/complete", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = completeWorkOrderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid completion proof payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await fieldServiceService.completeWorkOrder(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to complete work order.";
      return reply.code(message === "Work order not found." ? 404 : 409).send({ message });
    }
  });
}
