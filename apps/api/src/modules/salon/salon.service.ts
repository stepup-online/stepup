import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type {
  CreateSalonAppointmentInput,
  CreateSalonClientInput,
  CreateSalonServiceInput,
  UpdateSalonAppointmentStatusInput,
} from "./salon.schema";

function hoursUntil(value: Date | string) {
  const time =
    value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Math.floor((time - Date.now()) / (1000 * 60 * 60));
}

function getAppointmentReadiness(appointment: any) {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const hoursToVisit = hoursUntil(appointment.scheduledAt);

  if (
    !appointment.client?.phone?.trim() &&
    !appointment.client?.email?.trim()
  ) {
    blockers.push("Client contact details are missing.");
  }

  if (!appointment.stylistName?.trim()) {
    warnings.push("Stylist assignment is missing.");
  }

  if (!appointment.notes?.trim()) {
    warnings.push("Service notes are missing.");
  }

  if (!appointment.service?.price || appointment.service.price <= 0) {
    warnings.push("Service price is not configured.");
  }

  if (appointment.status === "COMPLETED" && !appointment.notes?.trim()) {
    blockers.push("Completed appointments need closure notes.");
  }

  if (appointment.status === "BOOKED" && hoursToVisit < 0) {
    warnings.push("This booked appointment is already overdue.");
  }

  return {
    appointment: {
      id: appointment.id,
      bookingRef: appointment.bookingRef,
      status: appointment.status,
      scheduledAt: appointment.scheduledAt,
      serviceName: appointment.service?.name ?? null,
      clientName: appointment.client?.fullName ?? null,
    },
    blockers,
    warnings,
    recommendedAction:
      blockers.length > 0
        ? "fix_booking_blockers"
        : appointment.status === "BOOKED" && hoursToVisit < 0
          ? "recover_overdue_booking"
          : appointment.status === "CONFIRMED"
            ? "prepare_service"
            : "monitor_appointment",
    metrics: {
      hoursToVisit,
      hasClientContact: Boolean(
        appointment.client?.phone?.trim() || appointment.client?.email?.trim(),
      ),
      hasStylist: Boolean(appointment.stylistName?.trim()),
      hasNotes: Boolean(appointment.notes?.trim()),
    },
  };
}

export const salonService = {
  async listServices(session: RequestSession) {
    return prisma.salonService.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        appointments: { orderBy: { scheduledAt: "desc" }, take: 5 },
      },
      orderBy: { updatedAt: "desc" },
    });
  },

  async listClients(session: RequestSession) {
    return prisma.salonClient.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        appointments: {
          include: { service: true },
          orderBy: { scheduledAt: "desc" },
          take: 5,
        },
      },
      orderBy: { updatedAt: "desc" },
    });
  },

  async listAppointments(session: RequestSession) {
    return prisma.salonAppointment.findMany({
      where: { tenantId: session.tenant.id },
      include: { service: true, client: true },
      orderBy: [{ scheduledAt: "asc" }],
    });
  },

  async getSummary(session: RequestSession) {
    // ⚡ Bolt Optimization: Replaced in-memory array filtering (using .findMany) with database-level aggregations (using .count).
    // This resolves a major N+1 memory bloat risk where large numbers of salon entities were loaded into Node.js
    // just to calculate lengths. Expected Impact: Significantly lower memory footprint and faster response time for large datasets.
    const [
      totalServices,
      activeServices,
      totalClients,
      activeClients,
      bookedToday,
    ] = await Promise.all([
      prisma.salonService.count({ where: { tenantId: session.tenant.id } }),
      prisma.salonService.count({
        where: { tenantId: session.tenant.id, status: "ACTIVE" },
      }),
      prisma.salonClient.count({ where: { tenantId: session.tenant.id } }),
      prisma.salonClient.count({
        where: { tenantId: session.tenant.id, status: "ACTIVE" },
      }),
      prisma.salonAppointment.count({
        where: {
          tenantId: session.tenant.id,
          status: { in: ["BOOKED", "CONFIRMED", "IN_SERVICE"] },
        },
      }),
    ]);

    return {
      totalServices,
      activeServices,
      totalClients,
      activeClients,
      bookedToday,
    };
  },

  async getOpsQueue(session: RequestSession) {
    const [services, clients, appointments] = await Promise.all([
      prisma.salonService.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.salonClient.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.salonAppointment.findMany({
        where: { tenantId: session.tenant.id },
        include: { service: true, client: true },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    const serviceItems = services
      .map((service) => {
        const reasons: string[] = [];
        if (service.price <= 0)
          reasons.push("Service price is not configured.");
        if (service.durationMins <= 0)
          reasons.push("Service duration is invalid.");
        if (!reasons.length) return null;
        return {
          id: service.id,
          kind: "service",
          title: service.name,
          priority: service.price <= 0 ? "high" : "medium",
          reasons,
          recommendedAction: "complete_service_setup",
          updatedAt: service.updatedAt,
        };
      })
      .filter(Boolean);

    const clientItems = clients
      .map((client) => {
        const reasons: string[] = [];
        if (!client.phone?.trim() && !client.email?.trim())
          reasons.push("Client contact details are missing.");
        if (!reasons.length) return null;
        return {
          id: client.id,
          kind: "client",
          title: client.fullName,
          priority: "medium",
          reasons,
          recommendedAction: "complete_client_profile",
          updatedAt: client.updatedAt,
        };
      })
      .filter(Boolean);

    const appointmentItems = appointments
      .map((appointment) => {
        const readiness = getAppointmentReadiness(appointment);
        const reasons = [...readiness.blockers, ...readiness.warnings];
        if (!reasons.length) return null;
        return {
          id: appointment.id,
          kind: "appointment",
          title: appointment.bookingRef,
          priority:
            readiness.blockers.length > 0
              ? "critical"
              : readiness.metrics.hoursToVisit < 0
                ? "high"
                : "medium",
          reasons,
          recommendedAction: readiness.recommendedAction,
          updatedAt: appointment.updatedAt,
        };
      })
      .filter(Boolean);

    const items = [...serviceItems, ...clientItems, ...appointmentItems].sort(
      (left: any, right: any) =>
        +new Date(right.updatedAt) - +new Date(left.updatedAt),
    );

    return {
      summary: {
        total: items.length,
        critical: items.filter((item: any) => item.priority === "critical")
          .length,
        high: items.filter((item: any) => item.priority === "high").length,
        medium: items.filter((item: any) => item.priority === "medium").length,
      },
      items,
    };
  },

  async getAppointmentReadiness(
    session: RequestSession,
    appointmentId: string,
  ) {
    const appointment = await prisma.salonAppointment.findFirst({
      where: { id: appointmentId, tenantId: session.tenant.id },
      include: { service: true, client: true },
    });

    if (!appointment) throw new Error("Salon appointment not found.");
    return getAppointmentReadiness(appointment);
  },

  async createService(session: RequestSession, input: CreateSalonServiceInput) {
    const created = await prisma.salonService.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        ...input,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "salon.service.create",
        entityType: "salon_service",
        entityId: created.id,
      },
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "salon",
      sourceRef: created.id,
      title: `Salon service added: ${created.name}`,
      content: `${created.name} was added under ${created.category ?? "general"} with duration ${created.durationMins} minutes.`,
      tags: ["salon", "service", (created.category ?? "general").toLowerCase()],
    });

    return created;
  },

  async createClient(session: RequestSession, input: CreateSalonClientInput) {
    const created = await prisma.salonClient.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        ...input,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "salon.client.create",
        entityType: "salon_client",
        entityId: created.id,
      },
    });

    return created;
  },

  async createAppointment(
    session: RequestSession,
    input: CreateSalonAppointmentInput,
  ) {
    const [service, client] = await Promise.all([
      prisma.salonService.findFirst({
        where: { id: input.serviceId, tenantId: session.tenant.id },
      }),
      prisma.salonClient.findFirst({
        where: { id: input.clientId, tenantId: session.tenant.id },
      }),
    ]);

    if (!service) throw new Error("Salon service not found.");
    if (!client) throw new Error("Salon client not found.");

    const created = await prisma.salonAppointment.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        bookingRef: input.bookingRef,
        serviceId: service.id,
        clientId: client.id,
        stylistName: input.stylistName,
        scheduledAt: new Date(input.scheduledAt),
        notes: input.notes,
      },
      include: { service: true, client: true },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "salon.appointment.create",
        entityType: "salon_appointment",
        entityId: created.id,
      },
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "salon",
      sourceRef: created.id,
      title: `Salon booking created: ${created.bookingRef}`,
      content: `${created.client.fullName} booked ${created.service.name} for ${created.scheduledAt.toISOString()}.`,
      tags: ["salon", "appointment", "booking"],
    });

    return created;
  },

  async updateAppointmentStatus(
    session: RequestSession,
    appointmentId: string,
    input: UpdateSalonAppointmentStatusInput,
  ) {
    const appointment = await prisma.salonAppointment.findFirst({
      where: { id: appointmentId, tenantId: session.tenant.id },
      include: { service: true, client: true },
    });
    if (!appointment) throw new Error("Salon appointment not found.");

    const readiness = getAppointmentReadiness({
      ...appointment,
      status: input.status,
      notes: input.notes ?? appointment.notes,
    });
    if (input.status === "COMPLETED" && readiness.blockers.length > 0) {
      throw new Error(readiness.blockers[0]!);
    }

    const updated = await prisma.salonAppointment.update({
      where: { id: appointment.id },
      data: {
        status: input.status,
        notes: input.notes ?? appointment.notes,
      },
      include: { service: true, client: true },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "salon.appointment.update",
        entityType: "salon_appointment",
        entityId: updated.id,
        payload: JSON.stringify({ status: updated.status }),
      },
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "salon",
      sourceRef: updated.id,
      title: `Salon booking ${updated.bookingRef} moved to ${updated.status}`,
      content: `${updated.service.name} for ${updated.client.fullName} is now ${updated.status}.`,
      tags: ["salon", "appointment-status", updated.status.toLowerCase()],
    });

    return updated;
  },
};
