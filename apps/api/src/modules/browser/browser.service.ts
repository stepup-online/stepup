import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";

export const service = {
  async list(session: RequestSession) {
    return prisma.browserProfile.findMany({ where: { tenantId: session.tenant.id }, orderBy: { createdAt: "desc" }, take: 20 });
  },
  async create(session: RequestSession, data: any) {
    return prisma.browserProfile.create({ data: { ...data, tenantId: session.tenant.id } });
  }
};
