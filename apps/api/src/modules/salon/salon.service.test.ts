import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    salonService: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn() },
    salonClient: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn() },
    salonAppointment: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
    auditLog: { create: vi.fn() }
  }
}));

vi.mock("../../lib/prisma", () => ({
  prisma: prismaMock
}));

const { atmaIngestServiceMock } = vi.hoisted(() => ({
  atmaIngestServiceMock: {
    addCompanyKnowledge: vi.fn()
  }
}));

vi.mock("../atma/atma-ingest.service", () => ({
  atmaIngestService: atmaIngestServiceMock
}));

import { salonService } from "./salon.service";

describe("salon service", () => {
  const session = {
    tenant: { id: "tenant-1" },
    user: { id: "user-1" }
  } as any;

  beforeEach(() => {
    Object.values(prismaMock).forEach((model: any) => {
      if (model.findMany) model.findMany.mockReset();
      if (model.findFirst) model.findFirst.mockReset();
      if (model.create) model.create.mockReset();
      if (model.update) model.update.mockReset();
    });
    atmaIngestServiceMock.addCompanyKnowledge.mockReset();
  });

  describe("getAppointmentReadiness", () => {
    it("reports missing client contact details as a blocker", async () => {
      prismaMock.salonAppointment.findFirst.mockResolvedValue({
        id: "app-1",
        tenantId: "tenant-1",
        scheduledAt: new Date(Date.now() + 1000 * 60 * 60 * 24), // tomorrow
        status: "BOOKED",
        client: {
          id: "client-1",
          phone: "",
          email: ""
        },
        service: {
          id: "service-1",
          price: 50
        },
        stylistName: "Alice",
        notes: "Some notes"
      });

      const readiness = await salonService.getAppointmentReadiness(session, "app-1");
      expect(readiness.blockers).toContain("Client contact details are missing.");
    });

    it("reports completed appointment without notes as a blocker", async () => {
      prismaMock.salonAppointment.findFirst.mockResolvedValue({
        id: "app-1",
        tenantId: "tenant-1",
        scheduledAt: new Date(Date.now() - 1000 * 60 * 60 * 24), // yesterday
        status: "COMPLETED",
        client: {
          id: "client-1",
          phone: "1234567890",
          email: "test@test.com"
        },
        service: {
          id: "service-1",
          price: 50
        },
        stylistName: "Alice",
        notes: ""
      });

      const readiness = await salonService.getAppointmentReadiness(session, "app-1");
      expect(readiness.blockers).toContain("Completed appointments need closure notes.");
    });

    it("reports overdue booked appointment as a warning", async () => {
      prismaMock.salonAppointment.findFirst.mockResolvedValue({
        id: "app-1",
        tenantId: "tenant-1",
        scheduledAt: new Date(Date.now() - 1000 * 60 * 60 * 24), // yesterday
        status: "BOOKED",
        client: {
          id: "client-1",
          phone: "1234567890",
          email: "test@test.com"
        },
        service: {
          id: "service-1",
          price: 50
        },
        stylistName: "Alice",
        notes: "Some notes"
      });

      const readiness = await salonService.getAppointmentReadiness(session, "app-1");
      expect(readiness.warnings).toContain("This booked appointment is already overdue.");
    });
  });

  describe("getOpsQueue", () => {
    it("flags services with invalid price or duration", async () => {
      prismaMock.salonService.findMany.mockResolvedValue([
        { id: "serv-1", name: "Free haircut", price: 0, durationMins: 30, updatedAt: new Date() },
        { id: "serv-2", name: "Instant trim", price: 20, durationMins: 0, updatedAt: new Date() },
        { id: "serv-3", name: "Normal haircut", price: 20, durationMins: 30, updatedAt: new Date() }
      ]);
      prismaMock.salonClient.findMany.mockResolvedValue([]);
      prismaMock.salonAppointment.findMany.mockResolvedValue([]);

      const queue = await salonService.getOpsQueue(session);

      const serv1Item = queue.items.find((i: any) => i.id === "serv-1");
      expect(serv1Item).toBeDefined();
      expect(serv1Item.reasons).toContain("Service price is not configured.");
      expect(serv1Item.priority).toBe("high");

      const serv2Item = queue.items.find((i: any) => i.id === "serv-2");
      expect(serv2Item).toBeDefined();
      expect(serv2Item.reasons).toContain("Service duration is invalid.");
      expect(serv2Item.priority).toBe("medium");

      const serv3Item = queue.items.find((i: any) => i.id === "serv-3");
      expect(serv3Item).toBeUndefined();
    });

    it("flags clients with missing contact details", async () => {
      prismaMock.salonService.findMany.mockResolvedValue([]);
      prismaMock.salonClient.findMany.mockResolvedValue([
        { id: "client-1", fullName: "No Contact", phone: "", email: "", updatedAt: new Date() },
        { id: "client-2", fullName: "Has Contact", phone: "123", email: "", updatedAt: new Date() }
      ]);
      prismaMock.salonAppointment.findMany.mockResolvedValue([]);

      const queue = await salonService.getOpsQueue(session);

      const client1Item = queue.items.find((i: any) => i.id === "client-1");
      expect(client1Item).toBeDefined();
      expect(client1Item.reasons).toContain("Client contact details are missing.");
      expect(client1Item.priority).toBe("medium");

      const client2Item = queue.items.find((i: any) => i.id === "client-2");
      expect(client2Item).toBeUndefined();
    });
  });

  describe("updateAppointmentStatus", () => {
    it("updates status when there are no blockers", async () => {
      prismaMock.salonAppointment.findFirst.mockResolvedValue({
        id: "app-1",
        tenantId: "tenant-1",
        scheduledAt: new Date(),
        status: "BOOKED",
        client: {
          id: "client-1",
          phone: "123",
          email: "test@test.com"
        },
        service: {
          id: "service-1",
          price: 50,
          name: "Haircut"
        },
        stylistName: "Alice",
        notes: "Some notes"
      });

      prismaMock.salonAppointment.update.mockResolvedValue({
        id: "app-1",
        status: "CONFIRMED",
        notes: "Some notes",
        bookingRef: "REF1",
        service: { name: "Haircut" },
        client: { fullName: "Bob" }
      });

      const updated = await salonService.updateAppointmentStatus(session, "app-1", {
        status: "CONFIRMED"
      });

      expect(updated.status).toBe("CONFIRMED");
      expect(prismaMock.salonAppointment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: "CONFIRMED" })
        })
      );
    });

    it("throws an error when updating to COMPLETED but missing closure notes", async () => {
      prismaMock.salonAppointment.findFirst.mockResolvedValue({
        id: "app-1",
        tenantId: "tenant-1",
        scheduledAt: new Date(),
        status: "IN_SERVICE",
        client: {
          id: "client-1",
          phone: "123",
          email: ""
        },
        service: {
          id: "service-1",
          price: 50
        },
        stylistName: "Alice",
        notes: ""
      });

      await expect(
        salonService.updateAppointmentStatus(session, "app-1", { status: "COMPLETED" })
      ).rejects.toThrow("Completed appointments need closure notes.");

      expect(prismaMock.salonAppointment.update).not.toHaveBeenCalled();
    });
  });
});
