import { describe, expect, it, vi, afterEach } from "vitest";
import { assistService } from "./assist.service";
import type { RequestSession } from "../../types/fastify";

describe("assistService", () => {
  describe("exportData", () => {
    const mockSession = {
      tenant: { id: "tenant_1" },
      user: { id: "user_1" }
    } as RequestSession;

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("exports data in JSON format", async () => {
      const mockItems = [
        { id: "session_1", requesterName: "Alice" },
        { id: "session_2", requesterName: "Bob" }
      ];

      vi.spyOn(assistService, "listSessions").mockResolvedValue({
        totals: { items: 2, critical: 0, high: 0, blockedSessions: 0, overdueSessions: 0 },
        items: mockItems
      } as any);

      const result = await assistService.exportData(mockSession, { format: "json" });

      expect(result.format).toBe("json");
      expect(result.generatedAt).toBeDefined();
      expect(result.data.items).toEqual(mockItems);
      expect(assistService.listSessions).toHaveBeenCalledWith(mockSession);
    });

    it("exports data in CSV format", async () => {
      const mockItems = [
        {
          id: "session_1",
          requesterName: "Alice",
          requesterEmail: "alice@example.com",
          deviceLabel: "Device A",
          sessionCode: "CODE1",
          accessMode: "FULL",
          status: "COMPLETED",
          scheduledFor: "2023-01-01T10:00:00.000Z",
          startedAt: "2023-01-01T10:05:00.000Z",
          endedAt: "2023-01-01T10:30:00.000Z",
          updatedAt: "2023-01-01T10:30:00.000Z",
          notes: "All good"
        },
        {
          id: "session_2",
          requesterName: "Bob",
          requesterEmail: "bob@example.com",
          deviceLabel: "Device B",
          sessionCode: "CODE2",
          accessMode: "VIEW",
          status: "READY",
          scheduledFor: null,
          startedAt: null,
          endedAt: null,
          updatedAt: "2023-01-02T10:00:00.000Z",
          notes: null
        }
      ];

      vi.spyOn(assistService, "listSessions").mockResolvedValue({
        totals: { items: 2, critical: 0, high: 0, blockedSessions: 0, overdueSessions: 0 },
        items: mockItems
      } as any);

      const result = await assistService.exportData(mockSession, { format: "csv" });

      expect(result.format).toBe("csv");
      expect(result.generatedAt).toBeDefined();

      const csvLines = result.data.split("\n");

      // Check headers
      const headers = csvLines[0].split(",");
      expect(headers).toEqual([
        "sessionId", "requesterName", "requesterEmail", "deviceLabel",
        "sessionCode", "accessMode", "status", "scheduledFor",
        "startedAt", "endedAt", "updatedAt", "notes"
      ]);

      // Check first row
      expect(csvLines[1]).toBe(
        '"session_1","Alice","alice@example.com","Device A","CODE1","FULL","COMPLETED","2023-01-01T10:00:00.000Z","2023-01-01T10:05:00.000Z","2023-01-01T10:30:00.000Z","2023-01-01T10:30:00.000Z","All good"'
      );

      // Check second row (handling nulls properly)
      expect(csvLines[2]).toBe(
        '"session_2","Bob","bob@example.com","Device B","CODE2","VIEW","READY","","","","2023-01-02T10:00:00.000Z",""'
      );
    });

    it("handles empty items array for CSV export", async () => {
      vi.spyOn(assistService, "listSessions").mockResolvedValue({
        totals: { items: 0, critical: 0, high: 0, blockedSessions: 0, overdueSessions: 0 },
        items: []
      } as any);

      const result = await assistService.exportData(mockSession, { format: "csv" });

      expect(result.format).toBe("csv");
      expect(result.data).toBe("");
    });
  });
});
