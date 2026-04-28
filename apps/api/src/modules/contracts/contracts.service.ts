import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateContractInput,
  QueryContractsInput,
  UpdateContractInput
} from "./contracts.schema";

const db = prisma;

export const contractsService = {
  async listContracts(session: RequestSession, query: QueryContractsInput) {
    const where: Prisma.ContractWhereInput = {
      tenantId: session.tenant.id
    };

    if (query.status) {
      where.status = query.status;
    }

    if (query.q) {
      where.OR = [
        { title: { contains: query.q } },
        { partyName: { contains: query.q } },
        { partyEmail: { contains: query.q } }
      ];
    }

    const [contracts, total] = await Promise.all([
      db.contract.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: query.limit,
        skip: query.offset
      }),
      db.contract.count({ where })
    ]);

    return { contracts, total };
  },

  async getContract(session: RequestSession, contractId: string) {
    const contract = await db.contract.findFirst({
      where: {
        id: contractId,
        tenantId: session.tenant.id
      }
    });

    if (!contract) {
      throw new Error("Contract not found.");
    }

    return contract;
  },

  async createContract(session: RequestSession, input: CreateContractInput) {
    return db.contract.create({
      data: {
        tenantId: session.tenant.id,
        title: input.title,
        status: input.status || "DRAFT",
        body: input.body,
        partyName: input.partyName,
        partyEmail: input.partyEmail,
        startDate: input.startDate,
        endDate: input.endDate,
        value: input.value,
        createdBy: session.user.id
      }
    });
  },

  async updateContract(
    session: RequestSession,
    contractId: string,
    input: UpdateContractInput
  ) {
    const existing = await db.contract.findFirst({
      where: { id: contractId, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Contract not found.");
    }

    return db.contract.update({
      where: { id: contractId },
      data: {
        title: input.title,
        status: input.status,
        body: input.body,
        partyName: input.partyName,
        partyEmail: input.partyEmail,
        startDate: input.startDate,
        endDate: input.endDate,
        value: input.value,
        updatedBy: session.user.id
      }
    });
  },

  async deleteContract(session: RequestSession, contractId: string) {
    const existing = await db.contract.findFirst({
      where: { id: contractId, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Contract not found.");
    }

    await db.contract.delete({
      where: { id: contractId }
    });

    return { success: true };
  }
};
