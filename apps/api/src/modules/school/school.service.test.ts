import { describe, expect, it, vi, beforeEach } from "vitest";
import { schoolService } from "./school.service";
import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";

vi.mock("../../lib/prisma", () => ({
  prisma: {
    schoolClass: {
      findMany: vi.fn(),
      count: vi.fn(),
    },
    schoolStudent: {
      findMany: vi.fn(),
    },
  }
}));

describe("schoolService", () => {
  const mockSession = {
    tenant: { id: "tenant-1" },
    user: { id: "user-1" }
  } as RequestSession;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("listClasses", () => {
    it("should query classes with correct tenant filtering", async () => {
      const mockClasses = [{ id: "c1", name: "Class 1" }];
      vi.mocked(prisma.schoolClass.findMany).mockResolvedValue(mockClasses as any);

      const result = await schoolService.listClasses(mockSession);

      expect(prisma.schoolClass.findMany).toHaveBeenCalledWith({
        where: { tenantId: "tenant-1" },
        include: { students: true },
        orderBy: { updatedAt: "desc" }
      });
      expect(result).toEqual(mockClasses);
    });
  });

  describe("listStudents", () => {
    it("should query students with correct tenant filtering and includes", async () => {
      const mockStudents = [{ id: "s1", fullName: "John Doe" }];
      vi.mocked(prisma.schoolStudent.findMany).mockResolvedValue(mockStudents as any);

      const result = await schoolService.listStudents(mockSession);

      expect(prisma.schoolStudent.findMany).toHaveBeenCalledWith({
        where: { tenantId: "tenant-1" },
        include: {
          schoolClass: true,
          attendance: { orderBy: { attendanceDate: "desc" }, take: 5 }
        },
        orderBy: { updatedAt: "desc" }
      });
      expect(result).toEqual(mockStudents);
    });
  });

  describe("getSummary", () => {
    it("should return the correct summary based on students and classes", async () => {
      vi.mocked(prisma.schoolClass.count).mockResolvedValue(2);
      vi.mocked(prisma.schoolStudent.findMany).mockResolvedValue([
        { id: "s1", status: "ACTIVE", feeBalance: 100 },
        { id: "s2", status: "INACTIVE", feeBalance: 50 },
        { id: "s3", status: "ACTIVE", feeBalance: 0 },
      ] as any);

      const summary = await schoolService.getSummary(mockSession);

      expect(prisma.schoolClass.count).toHaveBeenCalledWith({ where: { tenantId: "tenant-1" } });
      expect(prisma.schoolStudent.findMany).toHaveBeenCalledWith({ where: { tenantId: "tenant-1" } });

      expect(summary).toEqual({
        totalClasses: 2,
        totalStudents: 3,
        activeStudents: 2,
        feeDue: 150
      });
    });
  });

  describe("getOpsQueue", () => {
    it("should generate correct ops queue items and priorities", async () => {
      vi.mocked(prisma.schoolClass.findMany).mockResolvedValue([
        {
          id: "c1",
          name: "Class 1",
          section: "A",
          classTeacher: "", // missing teacher -> high priority
          students: [], // no students
          updatedAt: new Date("2026-01-01")
        }
      ] as any);

      vi.mocked(prisma.schoolStudent.findMany).mockResolvedValue([
        {
          id: "s1",
          fullName: "John Doe",
          classId: null, // missing class -> blocker (critical)
          feeBalance: 100, // fee -> warning
          attendance: [], // no attendance -> warning
          parentName: "Jane Doe",
          parentPhone: "1234567890",
          updatedAt: new Date("2026-01-02")
        }
      ] as any);

      const queue = await schoolService.getOpsQueue(mockSession);

      expect(queue.summary).toEqual({
        total: 2,
        critical: 1, // s1
        high: 1,     // c1
        medium: 0
      });

      expect(queue.items).toHaveLength(2);

      const s1Item = queue.items.find(i => i.id === "s1");
      expect(s1Item?.priority).toBe("critical");
      expect(s1Item?.recommendedAction).toBe("assign_class");
      expect(s1Item?.reasons).toContain("Student is not assigned to a class.");

      const c1Item = queue.items.find(i => i.id === "c1");
      expect(c1Item?.priority).toBe("high");
      expect(c1Item?.recommendedAction).toBe("assign_teacher");
      expect(c1Item?.reasons).toContain("Class teacher is not assigned.");
    });
  });
});
