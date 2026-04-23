import type { FastifyInstance } from "fastify";
import { requirePermission, requireSession } from "../../plugins/auth";
import {
  assignRolePermissionsSchema,
  assignUserTenantRoleSchema,
  checkPermissionsSchema,
  createTenantRoleSchema,
  updateTenantRoleSchema
} from "./permissions.schema";
import { permissionsService } from "./permissions.service";

export async function permissionsRouter(server: FastifyInstance) {
  server.get("/api/v1/permissions/catalog", async (request, reply) => {
    if (!requirePermission(request, reply, ["permissions.read"])) {
      return;
    }

    return reply.send(await permissionsService.listPermissionCatalog());
  });

  server.get("/api/v1/permissions/roles", async (request, reply) => {
    if (!requirePermission(request, reply, ["permissions.read"])) {
      return;
    }

    return reply.send(await permissionsService.listTenantRoles(request.session!));
  });

  server.get("/api/v1/permissions/roles/:id", async (request, reply) => {
    if (!requirePermission(request, reply, ["permissions.read"])) {
      return;
    }

    try {
      return reply.send(
        await permissionsService.getTenantRole(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to get tenant role.";
      return reply.code(message === "Tenant role not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/permissions/roles", async (request, reply) => {
    if (!requirePermission(request, reply, ["permissions.manage"])) {
      return;
    }

    const parsed = createTenantRoleSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid tenant role payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(await permissionsService.createTenantRole(request.session!, parsed.data));
    } catch (error) {
      return reply.code(409).send({
        message: error instanceof Error ? error.message : "Unable to create tenant role."
      });
    }
  });

  server.put("/api/v1/permissions/roles/:id", async (request, reply) => {
    if (!requirePermission(request, reply, ["permissions.manage"])) {
      return;
    }

    const parsed = updateTenantRoleSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid tenant role update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(await permissionsService.updateTenantRole(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update tenant role.";
      return reply.code(message === "Tenant role not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/permissions/roles/:id", async (request, reply) => {
    if (!requirePermission(request, reply, ["permissions.manage"])) {
      return;
    }

    try {
      return reply.send(await permissionsService.deleteTenantRole(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete tenant role.";
      return reply.code(message === "Tenant role not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/permissions/roles/:id/permissions", async (request, reply) => {
    if (!requirePermission(request, reply, ["permissions.manage"])) {
      return;
    }

    const parsed = assignRolePermissionsSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid tenant role permission payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await permissionsService.assignRolePermissions(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update tenant role permissions.";
      return reply.code(message === "Tenant role not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/permissions/roles/:id/users", async (request, reply) => {
    if (!requirePermission(request, reply, ["permissions.manage"])) {
      return;
    }

    const parsed = assignUserTenantRoleSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid tenant role assignment payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await permissionsService.assignUserRole(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data.userId
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to assign tenant role.";
      return reply.code(
        message === "Tenant role not found." || message === "User not found." ? 404 : 409
      ).send({ message });
    }
  });

  server.delete("/api/v1/permissions/roles/:id/users/:userId", async (request, reply) => {
    if (!requirePermission(request, reply, ["permissions.manage"])) {
      return;
    }

    try {
      return reply.send(
        await permissionsService.removeUserRole(
          request.session!,
          String((request.params as { id: string }).id),
          String((request.params as { userId: string }).userId)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to remove tenant role assignment.";
      return reply.code(message === "Role assignment not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/permissions/me", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send({
      permissions: request.session!.permissions,
      tenantRoles: request.session!.user.tenantRoles
    });
  });

  server.post("/api/v1/permissions/check", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = checkPermissionsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid check permissions payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await permissionsService.checkPermissions(request.session!, parsed.data));
  });
}
