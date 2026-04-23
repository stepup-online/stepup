import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createSalonAppointmentSchema,
  createSalonClientSchema,
  createSalonServiceSchema,
  updateSalonAppointmentStatusSchema
} from "./salon.schema";
import { salonService } from "./salon.service";

export async function salonRouter(server: FastifyInstance) {
  server.get("/api/v1/salon/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await salonService.getOpsQueue(request.session!));
  });

  server.get("/api/v1/salon/services", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await salonService.listServices(request.session!));
  });

  server.get("/api/v1/salon/clients", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await salonService.listClients(request.session!));
  });

  server.get("/api/v1/salon/appointments", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await salonService.listAppointments(request.session!));
  });

  server.get("/api/v1/salon/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await salonService.getSummary(request.session!));
  });

  server.get("/api/v1/salon/appointments/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await salonService.getAppointmentReadiness(
          request.session!,
          String((request.params as { id?: string }).id ?? "")
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load salon appointment readiness.";
      return reply.code(message === "Salon appointment not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/salon/services", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createSalonServiceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid salon service payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.code(201).send(await salonService.createService(request.session!, parsed.data));
  });

  server.post("/api/v1/salon/clients", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createSalonClientSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid salon client payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.code(201).send(await salonService.createClient(request.session!, parsed.data));
  });

  server.post("/api/v1/salon/appointments", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createSalonAppointmentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid salon appointment payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await salonService.createAppointment(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create salon appointment.";
      return reply
        .code(
          message === "Salon service not found." || message === "Salon client not found."
            ? 404
            : 409
        )
        .send({ message });
    }
  });

  server.patch("/api/v1/salon/appointments/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateSalonAppointmentStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid salon appointment status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await salonService.updateAppointmentStatus(
          request.session!,
          String((request.params as { id?: string }).id ?? ""),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update salon appointment.";
      return reply.code(message === "Salon appointment not found." ? 404 : 409).send({ message });
    }
  });
}
