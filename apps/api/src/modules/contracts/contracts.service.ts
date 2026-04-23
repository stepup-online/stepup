import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type { CreateContractInput, UpdateContractInput } from "./contracts.schema";

const db = prisma;

export const contractsService = {
  async listContracts(session: RequestSession) {
    return db.contract.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: { createdAt: "desc" }
    });
  },

  async getContract(session: RequestSession, id: string) {
    const contract = await db.contract.findUnique({
      where: { id }
    });

    if (!contract || contract.tenantId !== session.tenant.id) {
      throw new Error("Contract not found.");
    }

    return contract;
  },

  async createContract(session: RequestSession, payload: CreateContractInput) {
    return db.contract.create({
      data: {
        tenantId: session.tenant.id,
        title: payload.title,
        status: payload.status,
        content: payload.content,
        value: payload.value,
        partyName: payload.partyName,
        partyEmail: payload.partyEmail
      }
    });
  },

  async updateContract(session: RequestSession, id: string, payload: UpdateContractInput) {
    const existing = await db.contract.findUnique({
      where: { id }
    });

    if (!existing || existing.tenantId !== session.tenant.id) {
      throw new Error("Contract not found.");
    }

    return db.contract.update({
      where: { id },
      data: payload
    });
  },

  async deleteContract(session: RequestSession, id: string) {
    const existing = await db.contract.findUnique({
      where: { id }
    });

    if (!existing || existing.tenantId !== session.tenant.id) {
      throw new Error("Contract not found.");
    }

    return db.contract.delete({
      where: { id }
    });
  }
};
