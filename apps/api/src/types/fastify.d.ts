import type { UserRole } from "@prisma/client";

export type RequestSession = {
  sessionId: string;
  tenant: {
    id: string;
    name: string;
    slug: string;
  };
  permissions: string[];
  user: {
    id: string;
    email: string;
    fullName: string;
    role: UserRole;
    tenantRoles: Array<{
      id: string;
      key: string;
      name: string;
      isSystem: boolean;
    }>;
  };
};

declare module "fastify" {
  interface FastifyRequest {
    session: RequestSession | null;
    rawBody?: string;
  }
}
