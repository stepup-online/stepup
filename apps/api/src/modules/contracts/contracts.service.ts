import { prisma as db } from "../../lib/prisma";

export const contractsService = {
  async createContract(tenantId: string, data: any) {
    return db.contract.create({
      data: {
        ...data,
        tenantId,
      },
    });
  },

  async getContracts(tenantId: string, skip: number, take: number) {
    const [items, total] = await Promise.all([
      db.contract.findMany({
        where: { tenantId },
        skip,
        take,
        orderBy: { createdAt: "desc" },
      }),
      db.contract.count({
        where: { tenantId },
      }),
    ]);
    return { items, total };
  },

  async getContractById(tenantId: string, contractId: string) {
    return db.contract.findFirst({
      where: {
        id: contractId,
        tenantId,
      },
    });
  },

  async updateContract(tenantId: string, contractId: string, data: any) {
    const contract = await db.contract.findFirst({
      where: { id: contractId, tenantId },
    });
    if (!contract) throw new Error("Contract not found");

    return db.contract.update({
      where: { id: contractId },
      data,
    });
  },

  async deleteContract(tenantId: string, contractId: string) {
    const contract = await db.contract.findFirst({
      where: { id: contractId, tenantId },
    });
    if (!contract) throw new Error("Contract not found");

    return db.contract.delete({
      where: { id: contractId },
    });
  },
};
