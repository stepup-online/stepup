import { describe, it, expect, vi } from "vitest";
import { bankReconService } from "./bank-recon.service";
import { prisma } from "../../lib/prisma";

vi.mock("../../lib/prisma", () => ({
  prisma: {
    bankStatementImport: {
      findFirst: vi.fn(),
    },
    bankStatementLine: {
      update: vi.fn(),
    },
    invoice: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
    purchaseBill: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
    purchaseOrder: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
    ledgerEntry: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    }
  }
}));

// Mock publishTenantEvent
vi.mock("../../lib/realtime", () => ({
  publishTenantEvent: vi.fn(),
}));

describe("bank-recon auto match benchmark", () => {
  it("benchmarks findAutoMatchTarget indirectly through autoMatchImport", async () => {
    const tenantId = "tenant-1";
    const importId = "import-1";

    // Create a mock line with a long narration, producing many searchable tokens.
    // Length >= 4 to be considered a searchable token.
    const tokens = Array.from({ length: 50 }, (_, i) => `TOKEN${i}`);
    const narration = tokens.join(" ");

    const mockImport = {
      id: importId,
      tenantId,
      lines: [
        {
          id: "line-1",
          status: "OPEN",
          direction: "CREDIT",
          reference: null,
          narration,
          amount: 100,
          txnDate: new Date()
        }
      ]
    };

    (prisma.bankStatementImport.findFirst as any).mockResolvedValue(mockImport);

    // Simulate DB delay
    const delay = (ms: number) => new Promise(r => setTimeout(r, ms));
    const delayMs = 2; // 2ms per query

    const findFirstMock = async () => {
      await delay(delayMs);
      return null; // Return null so it goes through all tokens
    };

    const findManyMock = async () => {
      await delay(delayMs);
      return [];
    };

    (prisma.invoice.findFirst as any).mockImplementation(findFirstMock);
    (prisma.purchaseBill.findFirst as any).mockImplementation(findFirstMock);
    (prisma.purchaseOrder.findFirst as any).mockImplementation(findFirstMock);
    (prisma.ledgerEntry.findFirst as any).mockImplementation(findFirstMock);

    (prisma.invoice.findMany as any).mockImplementation(findManyMock);
    (prisma.purchaseBill.findMany as any).mockImplementation(findManyMock);
    (prisma.purchaseOrder.findMany as any).mockImplementation(findManyMock);
    (prisma.ledgerEntry.findMany as any).mockImplementation(findManyMock);

    const start = Date.now();
    await bankReconService.autoMatchImport({ tenant: { id: tenantId }, user: { id: "user-1" } } as any, importId);
    const end = Date.now();

    const duration = end - start;
    console.log(`\n\n--- BENCHMARK ---`);
    console.log(`Execution time for 50 tokens: ${duration} ms`);
    console.log(`-----------------\n\n`);

    expect(duration).toBeGreaterThan(0);
  });
});
