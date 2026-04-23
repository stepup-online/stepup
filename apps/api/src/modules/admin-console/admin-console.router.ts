import type { FastifyInstance } from "fastify";
import { requireRole } from "../../plugins/auth";
import {
  auditSearchQuerySchema,
  createPolicySchema,
  exportAdminConsoleQuerySchema,
  updateAdminConsoleUserStatusSchema,
  updatePolicySchema
} from "./admin-console.schema";
import { adminConsoleService } from "./admin-console.service";

export async function adminConsoleRouter(server: FastifyInstance) {
  server.get("/api/v1/admin-console/overview", async (request, reply) => {
    if (!requireRole(request, reply, ["OWNER", "ADMIN"])) {
      return;
    }

    return reply.send(await adminConsoleService.getOverview(request.session!));
  });

  server.get("/api/v1/admin-console/report", async (request, reply) => {
    if (!requireRole(request, reply, ["OWNER", "ADMIN"])) {
      return;
    }

    return reply.send(await adminConsoleService.getReport(request.session!));
  });

  server.get("/api/v1/admin-console/export", async (request, reply) => {
    if (!requireRole(request, reply, ["OWNER", "ADMIN"])) {
      return;
    }

    const parsed = exportAdminConsoleQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid admin export query.", errors: parsed.error.flatten().fieldErrors });
    }

    return reply.send(await adminConsoleService.exportData(request.session!, parsed.data));
  });

  server.post("/api/v1/admin-console/sessions/:id/revoke", async (request, reply) => {
    if (!requireRole(request, reply, ["OWNER", "ADMIN"])) {
      return;
    }

    try {
      return reply.send(
        await adminConsoleService.revokeSession(request.session!, String((request.params as { id: string }).id))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to revoke session.";
      return reply.code(message === "Session not found." ? 404 : 409).send({ message });
    }
  });

  server.patch("/api/v1/admin-console/users/:id/status", async (request, reply) => {
    if (!requireRole(request, reply, ["OWNER", "ADMIN"])) {
      return;
    }

    const parsed = updateAdminConsoleUserStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid user status payload.", errors: parsed.error.flatten().fieldErrors });
    }

    try {
      return reply.send(
        await adminConsoleService.updateUserStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update user status.";
      return reply.code(message === "User not found." ? 404 : 409).send({ message });
    }
  });

  // Policies
  server.get("/api/v1/admin-console/policies", async (request, reply) => {
    if (!requireRole(request, reply, ["OWNER", "ADMIN"])) {
      return;
    }
    return reply.send(await adminConsoleService.listPolicies(request.session!));
  });

  server.post("/api/v1/admin-console/policies", async (request, reply) => {
    if (!requireRole(request, reply, ["OWNER", "ADMIN"])) {
      return;
    }
    const parsed = createPolicySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid policy payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await adminConsoleService.createPolicy(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create policy.";
      return reply.code(409).send({ message });
    }
  });

  server.put("/api/v1/admin-console/policies/:id", async (request, reply) => {
    if (!requireRole(request, reply, ["OWNER", "ADMIN"])) {
      return;
    }
    const parsed = updatePolicySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid policy update payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await adminConsoleService.updatePolicy(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update policy.";
      return reply.code(message === "Policy not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/admin-console/policies/:id", async (request, reply) => {
    if (!requireRole(request, reply, ["OWNER", "ADMIN"])) {
      return;
    }
    try {
      return reply.send(await adminConsoleService.deletePolicy(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete policy.";
      return reply.code(message === "Policy not found." ? 404 : 409).send({ message });
    }
  });

  // Audit tooling
  server.get("/api/v1/admin-console/audit", async (request, reply) => {
    if (!requireRole(request, reply, ["OWNER", "ADMIN"])) {
      return;
    }
    const parsed = auditSearchQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid audit search query.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await adminConsoleService.searchAudit(request.session!, parsed.data));
  });

  // Health views
  server.get("/api/v1/admin-console/health", async (request, reply) => {
    if (!requireRole(request, reply, ["OWNER", "ADMIN"])) {
      return;
    }
    return reply.send(await adminConsoleService.getHealth(request.session!));
  });

  server.get("/api/v1/admin-console/health/dependencies", async (request, reply) => {
    if (!requireRole(request, reply, ["OWNER", "ADMIN"])) {
      return;
    }
    return reply.send(await adminConsoleService.getDependencyHealth(request.session!));
  });
}
