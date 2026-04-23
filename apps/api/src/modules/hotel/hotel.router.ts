import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createHotelReservationSchema,
  createHotelRoomSchema,
  exportHotelSuiteQuerySchema,
  updateHotelReservationSchema,
  updateHotelReservationStatusSchema,
  updateHotelRoomSchema
} from "./hotel.schema";
import { hotelService } from "./hotel.service";

export async function hotelRouter(server: FastifyInstance) {
  server.get("/api/v1/hotel/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await hotelService.getOpsQueue(request.session!));
  });

  server.get("/api/v1/hotel/rooms", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await hotelService.listRooms(request.session!));
  });

  server.get("/api/v1/hotel/reservations", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await hotelService.listReservations(request.session!));
  });

  server.get("/api/v1/hotel/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await hotelService.getSummary(request.session!));
  });
  server.get("/api/v1/hotel/reservations/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await hotelService.getReservationReadiness(request.session!, String((request.params as { id?: string }).id ?? "")));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load hotel reservation readiness.";
      return reply.code(message === "Hotel reservation not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/hotel/rooms", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createHotelRoomSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid hotel room payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.code(201).send(await hotelService.createRoom(request.session!, parsed.data));
  });

  server.post("/api/v1/hotel/reservations", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createHotelReservationSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid hotel reservation payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply
        .code(201)
        .send(await hotelService.createReservation(request.session!, parsed.data));
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to create hotel reservation.";
      return reply.code(message === "Hotel room not found." ? 404 : 409).send({ message });
    }
  });

  server.patch("/api/v1/hotel/reservations/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateHotelReservationStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid hotel reservation status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await hotelService.updateReservationStatus(
          request.session!,
          String((request.params as { id?: string }).id ?? ""),
          parsed.data
        )
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to update hotel reservation.";
      return reply.code(message === "Hotel reservation not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/hotel/rooms/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await hotelService.getRoomById(request.session!, String((request.params as { id?: string }).id ?? "")));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load hotel room.";
      return reply.code(404).send({ message });
    }
  });
  server.get("/api/v1/hotel/reservations/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await hotelService.getReservationById(request.session!, String((request.params as { id?: string }).id ?? "")));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load hotel reservation.";
      return reply.code(404).send({ message });
    }
  });
  server.patch("/api/v1/hotel/rooms/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateHotelRoomSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid hotel room update.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await hotelService.updateRoom(request.session!, String((request.params as { id?: string }).id ?? ""), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update hotel room.";
      return reply.code(message === "Hotel room not found." ? 404 : 409).send({ message });
    }
  });
  server.patch("/api/v1/hotel/reservations/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateHotelReservationSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid hotel reservation update.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await hotelService.updateReservation(request.session!, String((request.params as { id?: string }).id ?? ""), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update hotel reservation.";
      return reply.code(message === "Hotel reservation not found." || message === "Hotel room not found." ? 404 : 409).send({ message });
    }
  });
  server.delete("/api/v1/hotel/rooms/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      await hotelService.deleteRoom(request.session!, String((request.params as { id?: string }).id ?? ""));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete hotel room.";
      return reply.code(404).send({ message });
    }
  });
  server.delete("/api/v1/hotel/reservations/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      await hotelService.deleteReservation(request.session!, String((request.params as { id?: string }).id ?? ""));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete hotel reservation.";
      return reply.code(404).send({ message });
    }
  });
  server.post("/api/v1/hotel/rooms/:id/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.code(201).send(await hotelService.duplicateRoom(request.session!, String((request.params as { id?: string }).id ?? "")));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate hotel room.";
      return reply.code(404).send({ message });
    }
  });
  server.post("/api/v1/hotel/reservations/:id/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.code(201).send(await hotelService.duplicateReservation(request.session!, String((request.params as { id?: string }).id ?? "")));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate hotel reservation.";
      return reply.code(404).send({ message });
    }
  });
  server.get("/api/v1/hotel/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportHotelSuiteQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) return reply.code(400).send({ message: "Invalid export query.", errors: parsed.error.flatten().fieldErrors });
    const exported = await hotelService.exportData(request.session!, parsed.data.format);
    reply.header("content-type", parsed.data.format === "json" ? "application/json; charset=utf-8" : "text/plain; charset=utf-8");
    reply.header("content-disposition", `attachment; filename="${exported.filename}"`);
    return reply.send(exported.payload);
  });
}
