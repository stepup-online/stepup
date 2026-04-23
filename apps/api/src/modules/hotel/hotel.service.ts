import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type {
  CreateHotelReservationInput,
  CreateHotelRoomInput,
  UpdateHotelReservationInput,
  UpdateHotelReservationStatusInput,
  UpdateHotelRoomInput
} from "./hotel.schema";

function daysUntil(value: Date | string) {
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Math.floor((time - Date.now()) / (1000 * 60 * 60 * 24));
}

function getReservationReadiness(reservation: any) {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const daysToCheckIn = daysUntil(reservation.checkInDate);
  const daysToCheckOut = daysUntil(reservation.checkOutDate);

  if (!reservation.guestPhone?.trim() && !reservation.guestEmail?.trim()) {
    blockers.push("Guest contact details are missing.");
  }

  if (!reservation.totalAmount || reservation.totalAmount <= 0) {
    warnings.push("Reservation total amount is not configured.");
  }

  if (daysToCheckOut <= daysToCheckIn) {
    blockers.push("Check-out date must be after check-in date.");
  }

  if (reservation.status === "RESERVED" && daysToCheckIn < 0) {
    warnings.push("This reserved stay is already overdue for check-in.");
  }

  if (reservation.status === "CHECKED_IN" && !reservation.notes?.trim()) {
    warnings.push("Checked-in stays should carry front-desk notes.");
  }

  if (reservation.status === "CHECKED_OUT" && !reservation.notes?.trim()) {
    blockers.push("Checked-out stays need closure notes.");
  }

  return {
    reservation: {
      id: reservation.id,
      bookingRef: reservation.bookingRef,
      status: reservation.status,
      guestName: reservation.guestName,
      roomNumber: reservation.room?.roomNumber ?? null,
      checkInDate: reservation.checkInDate,
      checkOutDate: reservation.checkOutDate
    },
    blockers,
    warnings,
    recommendedAction:
      blockers.length > 0
        ? "fix_booking_blockers"
        : reservation.status === "RESERVED" && daysToCheckIn < 0
          ? "follow_up_check_in"
          : reservation.status === "CHECKED_IN"
            ? "monitor_stay"
            : "review_booking",
    metrics: {
      daysToCheckIn,
      daysToCheckOut,
      hasGuestContact: Boolean(reservation.guestPhone?.trim() || reservation.guestEmail?.trim()),
      hasNotes: Boolean(reservation.notes?.trim()),
      hasAmount: Boolean(reservation.totalAmount && reservation.totalAmount > 0)
    }
  };
}

export const hotelService = {
  async listRooms(session: RequestSession) {
    return prisma.hotelRoom.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        reservations: {
          orderBy: { checkInDate: "desc" },
          take: 5
        }
      },
      orderBy: { roomNumber: "asc" }
    });
  },

  async listReservations(session: RequestSession) {
    return prisma.hotelReservation.findMany({
      where: { tenantId: session.tenant.id },
      include: { room: true },
      orderBy: [{ checkInDate: "asc" }]
    });
  },

  async getSummary(session: RequestSession) {
    const [rooms, reservations] = await Promise.all([
      prisma.hotelRoom.findMany({ where: { tenantId: session.tenant.id } }),
      prisma.hotelReservation.findMany({ where: { tenantId: session.tenant.id } })
    ]);

    return {
      totalRooms: rooms.length,
      occupiedRooms: rooms.filter((room: any) => room.status === "OCCUPIED").length,
      reservedToday: reservations.filter((reservation: any) => reservation.status === "RESERVED").length,
      activeStays: reservations.filter((reservation: any) => reservation.status === "CHECKED_IN").length,
      expectedCheckouts: reservations.filter((reservation: any) => {
        const checkOut = new Date(reservation.checkOutDate);
        const now = new Date();
        return (
          reservation.status === "CHECKED_IN" &&
          checkOut.getFullYear() === now.getFullYear() &&
          checkOut.getMonth() === now.getMonth() &&
          checkOut.getDate() === now.getDate()
        );
      }).length
    };
  },

  async getOpsQueue(session: RequestSession) {
    const [rooms, reservations] = await Promise.all([
      prisma.hotelRoom.findMany({ where: { tenantId: session.tenant.id }, orderBy: { roomNumber: "asc" } }),
      prisma.hotelReservation.findMany({
        where: { tenantId: session.tenant.id },
        include: { room: true },
        orderBy: [{ checkInDate: "asc" }]
      })
    ]);

    const roomItems = rooms
      .map((room: any) => {
        const reasons: string[] = [];
        if (room.baseRate <= 0) {
          reasons.push("Base rate is not configured.");
        }
        if (room.capacity <= 0) {
          reasons.push("Room capacity is invalid.");
        }
        if (!reasons.length) {
          return null;
        }
        return {
          id: room.id,
          kind: "room",
          title: room.roomNumber,
          priority: "medium",
          reasons,
          recommendedAction: "complete_room_setup",
          updatedAt: room.updatedAt
        };
      })
      .filter(Boolean);

    const reservationItems = reservations
      .map((reservation: any) => {
        const readiness = getReservationReadiness(reservation);
        const reasons = [...readiness.blockers, ...readiness.warnings];
        if (!reasons.length) {
          return null;
        }
        return {
          id: reservation.id,
          kind: "reservation",
          title: reservation.bookingRef,
          priority:
            readiness.blockers.length > 0
              ? "critical"
              : readiness.metrics.daysToCheckIn < 0
                ? "high"
                : "medium",
          reasons,
          recommendedAction: readiness.recommendedAction,
          updatedAt: reservation.updatedAt
        };
      })
      .filter(Boolean);

    const items = [...roomItems, ...reservationItems].sort(
      (left: any, right: any) => +new Date(right.updatedAt) - +new Date(left.updatedAt)
    );

    return {
      summary: {
        total: items.length,
        critical: items.filter((item: any) => item.priority === "critical").length,
        high: items.filter((item: any) => item.priority === "high").length,
        medium: items.filter((item: any) => item.priority === "medium").length
      },
      items
    };
  },

  async getReservationReadiness(session: RequestSession, reservationId: string) {
    const reservation = await prisma.hotelReservation.findFirst({
      where: { id: reservationId, tenantId: session.tenant.id },
      include: { room: true }
    });

    if (!reservation) {
      throw new Error("Hotel reservation not found.");
    }

    return getReservationReadiness(reservation);
  },

  async createRoom(session: RequestSession, input: CreateHotelRoomInput) {
    const created = await prisma.hotelRoom.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        ...input
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "hotel.room.create",
        entityType: "hotel_room",
        entityId: created.id
      }
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "hotel",
      sourceRef: created.id,
      title: `Room added: ${created.roomNumber}`,
      content: `Room ${created.roomNumber} was added as ${created.roomType} with base rate ${created.baseRate}.`,
      tags: ["hotel", "room", created.roomType.toLowerCase()]
    });

    return created;
  },

  async createReservation(session: RequestSession, input: CreateHotelReservationInput) {
    const room = await prisma.hotelRoom.findFirst({
      where: { id: input.roomId, tenantId: session.tenant.id }
    });

    if (!room) {
      throw new Error("Hotel room not found.");
    }

    const checkInDate = new Date(input.checkInDate);
    const checkOutDate = new Date(input.checkOutDate);

    if (checkOutDate <= checkInDate) {
      throw new Error("Check-out date must be after check-in date.");
    }

    const overlappingReservation = await prisma.hotelReservation.findFirst({
      where: {
        tenantId: session.tenant.id,
        roomId: room.id,
        status: { notIn: ["CANCELLED", "CHECKED_OUT"] },
        NOT: [
          { checkOutDate: { lte: checkInDate } },
          { checkInDate: { gte: checkOutDate } }
        ]
      }
    });

    if (overlappingReservation) {
      throw new Error("Room already has an overlapping active reservation.");
    }

    const created = await prisma.hotelReservation.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        bookingRef: input.bookingRef,
        guestName: input.guestName,
        guestPhone: input.guestPhone,
        guestEmail: input.guestEmail,
        roomId: room.id,
        checkInDate,
        checkOutDate,
        adults: input.adults,
        children: input.children,
        totalAmount: input.totalAmount,
        source: input.source,
        notes: input.notes
      },
      include: { room: true }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "hotel.reservation.create",
        entityType: "hotel_reservation",
        entityId: created.id
      }
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "hotel",
      sourceRef: created.id,
      title: `Reservation created: ${created.bookingRef}`,
      content: `Reservation ${created.bookingRef} was created for ${created.guestName} in room ${created.room.roomNumber} from ${created.checkInDate.toISOString()} to ${created.checkOutDate.toISOString()}.`,
      tags: ["hotel", "reservation", created.source.toLowerCase()]
    });

    return created;
  },

  async updateReservationStatus(
    session: RequestSession,
    reservationId: string,
    input: UpdateHotelReservationStatusInput
  ) {
    const reservation = await prisma.hotelReservation.findFirst({
      where: { id: reservationId, tenantId: session.tenant.id },
      include: { room: true }
    });

    if (!reservation) {
      throw new Error("Hotel reservation not found.");
    }

    const readiness = getReservationReadiness({
      ...reservation,
      status: input.status,
      notes: input.notes ?? reservation.notes
    });

    if ((input.status === "CHECKED_IN" || input.status === "CHECKED_OUT") && readiness.blockers.length > 0) {
      throw new Error(readiness.blockers[0]!);
    }

    const updated = await prisma.hotelReservation.update({
      where: { id: reservation.id },
      data: {
        status: input.status,
        notes: input.notes ?? reservation.notes
      },
      include: { room: true }
    });

    if (input.status === "CHECKED_IN") {
      await prisma.hotelRoom.update({
        where: { id: reservation.roomId },
        data: { status: "OCCUPIED" }
      });
    }

    if (input.status === "CHECKED_OUT" || input.status === "CANCELLED") {
      await prisma.hotelRoom.update({
        where: { id: reservation.roomId },
        data: { status: "AVAILABLE" }
      });
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "hotel.reservation.update",
        entityType: "hotel_reservation",
        entityId: updated.id,
        payload: JSON.stringify({ status: updated.status })
      }
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "hotel",
      sourceRef: updated.id,
      title: `Reservation ${updated.bookingRef} moved to ${updated.status}`,
      content: `Reservation ${updated.bookingRef} for ${updated.guestName} in room ${updated.room.roomNumber} is now ${updated.status}.`,
      tags: ["hotel", "reservation-status", updated.status.toLowerCase()]
    });

    return updated;
  },
  async getRoomById(session: RequestSession, roomId: string) {
    const room = await prisma.hotelRoom.findFirst({ where: { id: roomId, tenantId: session.tenant.id }, include: { reservations: { orderBy: { checkInDate: "desc" }, take: 5 } } });
    if (!room) throw new Error("Hotel room not found.");
    return room;
  },
  async getReservationById(session: RequestSession, reservationId: string) {
    const reservation = await prisma.hotelReservation.findFirst({ where: { id: reservationId, tenantId: session.tenant.id }, include: { room: true } });
    if (!reservation) throw new Error("Hotel reservation not found.");
    return reservation;
  },
  async updateRoom(session: RequestSession, roomId: string, input: UpdateHotelRoomInput) {
    const room = await prisma.hotelRoom.findFirst({ where: { id: roomId, tenantId: session.tenant.id } });
    if (!room) throw new Error("Hotel room not found.");
    const updated = await prisma.hotelRoom.update({ where: { id: room.id }, data: { ...input, updatedAt: new Date() } });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "hotel.room.update", entityType: "hotel_room", entityId: updated.id, payload: JSON.stringify(input) } });
    return updated;
  },
  async updateReservation(session: RequestSession, reservationId: string, input: UpdateHotelReservationInput) {
    const reservation = await prisma.hotelReservation.findFirst({ where: { id: reservationId, tenantId: session.tenant.id } });
    if (!reservation) throw new Error("Hotel reservation not found.");
    if (input.roomId) {
      const room = await prisma.hotelRoom.findFirst({ where: { id: input.roomId, tenantId: session.tenant.id } });
      if (!room) throw new Error("Hotel room not found.");
    }
    const updated = await prisma.hotelReservation.update({
      where: { id: reservation.id },
      data: {
        bookingRef: input.bookingRef ?? reservation.bookingRef,
        guestName: input.guestName ?? reservation.guestName,
        guestPhone: input.guestPhone === null ? null : input.guestPhone ?? reservation.guestPhone,
        guestEmail: input.guestEmail === null ? null : input.guestEmail ?? reservation.guestEmail,
        roomId: input.roomId ?? reservation.roomId,
        checkInDate: input.checkInDate ? new Date(input.checkInDate) : reservation.checkInDate,
        checkOutDate: input.checkOutDate ? new Date(input.checkOutDate) : reservation.checkOutDate,
        adults: input.adults ?? reservation.adults,
        children: input.children ?? reservation.children,
        totalAmount: input.totalAmount ?? reservation.totalAmount,
        source: input.source ?? reservation.source,
        notes: input.notes === null ? null : input.notes ?? reservation.notes,
        updatedAt: new Date()
      },
      include: { room: true }
    });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "hotel.reservation.update", entityType: "hotel_reservation", entityId: updated.id, payload: JSON.stringify(input) } });
    return updated;
  },
  async deleteRoom(session: RequestSession, roomId: string) {
    const room = await prisma.hotelRoom.findFirst({ where: { id: roomId, tenantId: session.tenant.id } });
    if (!room) throw new Error("Hotel room not found.");
    await prisma.hotelRoom.delete({ where: { id: room.id } });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "hotel.room.delete", entityType: "hotel_room", entityId: roomId } });
    return { id: roomId, deleted: true };
  },
  async deleteReservation(session: RequestSession, reservationId: string) {
    const reservation = await prisma.hotelReservation.findFirst({ where: { id: reservationId, tenantId: session.tenant.id } });
    if (!reservation) throw new Error("Hotel reservation not found.");
    await prisma.hotelReservation.delete({ where: { id: reservation.id } });
    await prisma.hotelRoom.update({ where: { id: reservation.roomId }, data: { status: "AVAILABLE" } });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "hotel.reservation.delete", entityType: "hotel_reservation", entityId: reservationId } });
    return { id: reservationId, deleted: true };
  },
  async duplicateRoom(session: RequestSession, roomId: string) {
    const room = await prisma.hotelRoom.findFirst({ where: { id: roomId, tenantId: session.tenant.id } });
    if (!room) throw new Error("Hotel room not found.");
    const created = await prisma.hotelRoom.create({ data: { tenantId: session.tenant.id, createdBy: session.user.id, roomNumber: `${room.roomNumber}-copy`, roomType: room.roomType, floor: room.floor, baseRate: room.baseRate, capacity: room.capacity, status: room.status } });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "hotel.room.duplicate", entityType: "hotel_room", entityId: created.id } });
    return created;
  },
  async duplicateReservation(session: RequestSession, reservationId: string) {
    const reservation = await prisma.hotelReservation.findFirst({ where: { id: reservationId, tenantId: session.tenant.id }, include: { room: true } });
    if (!reservation) throw new Error("Hotel reservation not found.");
    const created = await prisma.hotelReservation.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        bookingRef: `${reservation.bookingRef}-copy`,
        guestName: reservation.guestName,
        guestPhone: reservation.guestPhone,
        guestEmail: reservation.guestEmail,
        roomId: reservation.roomId,
        checkInDate: new Date(reservation.checkInDate.getTime() + 24 * 60 * 60 * 1000),
        checkOutDate: new Date(reservation.checkOutDate.getTime() + 24 * 60 * 60 * 1000),
        adults: reservation.adults,
        children: reservation.children,
        totalAmount: reservation.totalAmount,
        source: reservation.source,
        notes: reservation.notes
      },
      include: { room: true }
    });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "hotel.reservation.duplicate", entityType: "hotel_reservation", entityId: created.id } });
    return created;
  },
  async exportData(session: RequestSession, format: "json" | "txt") {
    const [rooms, reservations] = await Promise.all([
      prisma.hotelRoom.findMany({ where: { tenantId: session.tenant.id }, include: { reservations: { orderBy: { checkInDate: "desc" }, take: 5 } }, orderBy: { roomNumber: "asc" } }),
      prisma.hotelReservation.findMany({ where: { tenantId: session.tenant.id }, include: { room: true }, orderBy: { checkInDate: "desc" } })
    ]);
    const payload = { rooms, reservations, exportedAt: new Date().toISOString() };
    if (format === "json") return { filename: "stepup-hotel-export.json", payload: JSON.stringify(payload, null, 2) };
    const lines: string[] = [`StepUp Hotel Export — ${new Date().toISOString()}`, `Rooms: ${rooms.length}`, `Reservations: ${reservations.length}`, ""];
    lines.push("--- Rooms ---");
    for (const r of rooms) lines.push(`${r.roomNumber} | ${r.roomType} | Floor: ${r.floor ?? "-"} | Rate: ₹${r.baseRate} | ${r.status}`);
    lines.push("", "--- Reservations ---");
    for (const r of reservations) lines.push(`${r.bookingRef} | ${r.guestName} | Room: ${r.room.roomNumber} | ${r.status} | Check-in: ${r.checkInDate.toISOString().slice(0, 10)}`);
    return { filename: "stepup-hotel-export.txt", payload: lines.join("\n") };
  }
};
