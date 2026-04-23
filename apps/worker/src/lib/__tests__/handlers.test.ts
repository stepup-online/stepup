import { describe, expect, it, vi, beforeEach } from "vitest";

// Vi mocks need to not reference external variables without hoisting
const reportRunUpdateMock = vi.fn();
const reportRunFindFirstMock = vi.fn();
const reportDefinitionFindFirstMock = vi.fn();

vi.mock("@prisma/client", () => {
  return {
    PrismaClient: vi.fn(() => ({
      reportRun: {
        findFirst: (...args: any[]) => reportRunFindFirstMock(...args),
        update: (...args: any[]) => reportRunUpdateMock(...args)
      },
      reportDefinition: {
        findFirst: (...args: any[]) => reportDefinitionFindFirstMock(...args),
        update: vi.fn()
      },
      invoice: { aggregate: vi.fn().mockResolvedValue({ _count: { id: 0 }, _sum: { totalAmount: 0 } }) },
      payrollRun: { aggregate: vi.fn().mockResolvedValue({ _count: { id: 0 }, _sum: { netTotal: 0 } }) },
      bookAccount: { aggregate: vi.fn().mockResolvedValue({ _count: { id: 0 }, _sum: { balance: 0 } }) },
      fileAsset: { create: vi.fn() }
    }))
  };
});

vi.mock("puppeteer", () => ({
  default: {
    launch: vi.fn().mockRejectedValue(new Error("Simulated Puppeteer Failure"))
  }
}));

import { handleReportsJob } from "../handlers.js";

describe("handleReportsJob", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should catch error and update reportRun with FAILED status if generation fails", async () => {
    const fakeJob = {
      id: "job-123",
      data: {
        runId: "run-123",
        reportId: "report-123",
        tenantId: "tenant-123",
        outputFormat: "PDF"
      }
    } as any;

    reportRunFindFirstMock.mockResolvedValueOnce({ id: "run-123", tenantId: "tenant-123" });
    reportDefinitionFindFirstMock.mockResolvedValueOnce({ id: "report-123", tenantId: "tenant-123", category: "FINANCE", name: "Test Report" });

    await expect(handleReportsJob(fakeJob)).rejects.toThrow("Simulated Puppeteer Failure");

    expect(reportRunUpdateMock).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "run-123" },
      data: expect.objectContaining({
        status: "FAILED",
        error: "Simulated Puppeteer Failure"
      })
    }));
  });

  it("should catch non-Error objects and use 'Unknown report generation failure.' message", async () => {
    const fakeJob = {
      id: "job-123",
      data: {
        runId: "run-123",
        reportId: "report-123",
        tenantId: "tenant-123",
        outputFormat: "PDF"
      }
    } as any;

    reportRunFindFirstMock.mockResolvedValueOnce({ id: "run-123", tenantId: "tenant-123" });
    reportDefinitionFindFirstMock.mockResolvedValueOnce({ id: "report-123", tenantId: "tenant-123", category: "FINANCE", name: "Test Report" });

    // override mock for puppeteer to throw string
    const puppeteer = await import("puppeteer");
    vi.mocked(puppeteer.default.launch).mockRejectedValueOnce("Some string error");

    await expect(handleReportsJob(fakeJob)).rejects.toThrow("Some string error");

    expect(reportRunUpdateMock).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "run-123" },
      data: expect.objectContaining({
        status: "FAILED",
        error: "Unknown report generation failure."
      })
    }));
  });
});
