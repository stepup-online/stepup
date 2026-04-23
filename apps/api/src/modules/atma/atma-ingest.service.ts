import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";

const db = prisma as any;

type PersonalMemoryInput = {
  source: string;
  title: string;
  content: string;
  tags?: string[];
};

type CompanyKnowledgeInput = {
  sourceModule: string;
  title: string;
  content: string;
  sourceRef?: string;
  tags?: string[];
  isPinned?: boolean;
};

export const atmaIngestService = {
  async addPersonalMemory(session: RequestSession, input: PersonalMemoryInput) {
    return db.atmaMemory.create({
      data: {
        tenantId: session.tenant.id,
        userId: session.user.id,
        scope: "PERSONAL",
        source: input.source,
        title: input.title,
        content: input.content,
        tags: input.tags ?? []
      }
    });
  },

  async addCompanyKnowledge(session: RequestSession, input: CompanyKnowledgeInput) {
    return db.atmaKnowledgeItem.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        title: input.title,
        content: input.content,
        sourceModule: input.sourceModule,
        sourceRef: input.sourceRef,
        tags: input.tags ?? [],
        isPinned: input.isPinned ?? false
      }
    });
  }
};
