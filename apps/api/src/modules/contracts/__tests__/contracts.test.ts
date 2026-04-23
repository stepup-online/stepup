import { describe, expect, it, vi } from "vitest";
import { contractsService } from "../contracts.service";

vi.mock("../../../lib/prisma", () => ({
  prisma: {
    contract: {
      create: vi.fn().mockResolvedValue({ id: "contract_1", title: "Test Contract" }),
      findMany: vi.fn().mockResolvedValue([{ id: "contract_1", title: "Test Contract" }]),
    }
  }
}));

describe("contractsService", () => {
  it("should create a contract", async () => {
    const result = await contractsService.createContract(
      { tenant: { id: "tenant_1", name: "Tenant 1", slug: "tenant-1" }, userId: "user_1", role: "admin", permissions: [], provider: "email" },
      { title: "Test Contract", content: "Test Content" }
    );
    expect(result.id).toBe("contract_1");
  });

  it("should list contracts", async () => {
    const result = await contractsService.listContracts({ tenant: { id: "tenant_1", name: "Tenant 1", slug: "tenant-1" }, userId: "user_1", role: "admin", permissions: [], provider: "email" });
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe("Test Contract");
  });
});
