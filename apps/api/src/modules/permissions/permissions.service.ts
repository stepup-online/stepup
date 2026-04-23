import { UserRole } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { notificationsService } from "../notifications/notifications.service";
import type { RequestSession } from "../../types/fastify";
import type {
  AssignRolePermissionsInput,
  CheckPermissionsInput,
  CreateTenantRoleInput,
  UpdateTenantRoleInput
} from "./permissions.schema";

const db = prisma as any;

const systemPermissions = [
  {
    key: "users.read",
    name: "Read users",
    description: "View workspace users and role assignments."
  },
  {
    key: "users.manage",
    name: "Manage users",
    description: "Create and update workspace users."
  },
  {
    key: "permissions.read",
    name: "Read permissions",
    description: "View permission catalog and tenant roles."
  },
  {
    key: "permissions.manage",
    name: "Manage permissions",
    description: "Create tenant roles and assign permissions."
  },
  {
    key: "settings.read",
    name: "Read settings",
    description: "View tenant settings and audit surfaces."
  },
  {
    key: "notifications.read",
    name: "Read notifications",
    description: "View tenant-scoped notifications and notification center items."
  },
  {
    key: "notifications.manage",
    name: "Manage notifications",
    description: "Create and broadcast tenant notifications."
  },
  {
    key: "settings.manage",
    name: "Manage settings",
    description: "Update tenant settings and configuration."
  },
  {
    key: "finance.read",
    name: "Read finance",
    description: "View finance and operations records."
  },
  {
    key: "finance.manage",
    name: "Manage finance",
    description: "Create and update finance and operations records."
  },
  {
    key: "build.read",
    name: "Read build",
    description: "View build and site runtime records."
  },
  {
    key: "build.manage",
    name: "Manage build",
    description: "Create and update build and site runtime records."
  },
  {
    key: "vault.read",
    name: "Read vault",
    description: "View vault items and TOTP codes."
  },
  {
    key: "vault.manage",
    name: "Manage vault",
    description: "Create and update vault items and policies."
  },
  {
    key: "assist.read",
    name: "Read assist",
    description: "View remote support sessions."
  },
  {
    key: "assist.manage",
    name: "Manage assist",
    description: "Create and manage remote support sessions."
  },
  {
    key: "mobile.read",
    name: "Read mobile",
    description: "View mobile devices and notifications."
  },
  {
    key: "mobile.manage",
    name: "Manage mobile",
    description: "Register and manage mobile devices."
  },
  {
    key: "admin.read",
    name: "Read admin",
    description: "View admin console overview and reports."
  },
  {
    key: "admin.manage",
    name: "Manage admin",
    description: "Manage admin policies and user status."
  }
] as const;

const defaultTenantRoles = [
  {
    key: "workspace-admin",
    name: "Workspace Admin",
    description: "Broad workspace administration access.",
    permissionKeys: [
      "users.read",
      "users.manage",
      "permissions.read",
      "permissions.manage",
      "settings.read",
      "notifications.read",
      "notifications.manage",
      "settings.manage",
      "finance.read",
      "finance.manage",
      "build.read",
      "build.manage",
      "vault.read",
      "vault.manage",
      "assist.read",
      "assist.manage",
      "mobile.read",
      "mobile.manage",
      "admin.read",
      "admin.manage"
    ]
  },
  {
    key: "finance-manager",
    name: "Finance Manager",
    description: "Finance and reconciliation access.",
    permissionKeys: ["finance.read", "finance.manage", "users.read", "settings.read"]
  },
  {
    key: "build-operator",
    name: "Build Operator",
    description: "Build and site runtime access.",
    permissionKeys: ["build.read", "build.manage", "settings.read"]
  },
  {
    key: "security-officer",
    name: "Security Officer",
    description: "Vault and policy management access.",
    permissionKeys: ["vault.read", "vault.manage", "permissions.read", "settings.read", "admin.read"]
  },
  {
    key: "support-agent",
    name: "Support Agent",
    description: "Assist session and mobile device access.",
    permissionKeys: ["assist.read", "assist.manage", "mobile.read", "settings.read", "notifications.read"]
  }
] as const;

const rolePermissionDefaults: Record<UserRole, string[]> = {
  [UserRole.OWNER]: systemPermissions.map((item) => item.key),
  [UserRole.ADMIN]: [
    "users.read",
    "users.manage",
    "permissions.read",
    "notifications.read",
    "settings.read",
    "settings.manage",
    "finance.read",
    "finance.manage",
    "build.read",
    "build.manage",
    "vault.read",
    "vault.manage",
    "assist.read",
    "assist.manage",
    "mobile.read",
    "mobile.manage",
    "admin.read",
    "admin.manage"
  ],
  [UserRole.USER]: [
    "settings.read",
    "notifications.read",
    "finance.read",
    "build.read",
    "vault.read",
    "assist.read",
    "mobile.read"
  ]
};

export const permissionsService = {
  getDefaultPermissionsForRole(role: UserRole) {
    return rolePermissionDefaults[role] ?? [];
  },

  async ensurePermissionCatalog() {
    for (const permission of systemPermissions) {
      await db.permissionDefinition.upsert({
        where: { key: permission.key },
        update: {
          name: permission.name,
          description: permission.description,
          isSystem: true
        },
        create: {
          key: permission.key,
          name: permission.name,
          description: permission.description,
          isSystem: true
        }
      });
    }
  },

  async ensureTenantRoles(tenantId: string, actorId: string) {
    await this.ensurePermissionCatalog();

    const permissions = await db.permissionDefinition.findMany({
      where: {
        key: {
          in: defaultTenantRoles.flatMap((role) => role.permissionKeys)
        }
      }
    });

    const permissionIdByKey = new Map(permissions.map((item: any) => [item.key, item.id]));

    await db.$transaction(async (tx: any) => {
      const tenantRoles = await Promise.all(
        defaultTenantRoles.map((role) =>
          tx.tenantRole.upsert({
            where: {
              tenantId_key: {
                tenantId,
                key: role.key
              }
            },
            update: {
              name: role.name,
              description: role.description,
              isSystem: true
            },
            create: {
              tenantId,
              key: role.key,
              name: role.name,
              description: role.description,
              isSystem: true,
              createdBy: actorId
            }
          })
        )
      );

      const permissionUpserts = [];
      for (let i = 0; i < defaultTenantRoles.length; i++) {
        const role = defaultTenantRoles[i];
        const tenantRole = tenantRoles[i];

        for (const permissionKey of role.permissionKeys) {
          const permissionId = permissionIdByKey.get(permissionKey);
          if (!permissionId) {
            continue;
          }

          permissionUpserts.push(
            tx.tenantRolePermission.upsert({
              where: {
                tenantRoleId_permissionId: {
                  tenantRoleId: tenantRole.id,
                  permissionId
                }
              },
              update: {},
              create: {
                tenantRoleId: tenantRole.id,
                permissionId
              }
            })
          );
        }
      }

      await Promise.all(permissionUpserts);
    });
  },

  async listPermissionCatalog() {
    await this.ensurePermissionCatalog();
    return db.permissionDefinition.findMany({
      orderBy: { key: "asc" }
    });
  },

  async listTenantRoles(session: RequestSession) {
    await this.ensureTenantRoles(session.tenant.id, session.user.id);
    return db.tenantRole.findMany({
      where: {
        tenantId: session.tenant.id
      },
      include: {
        permissions: {
          include: {
            permission: true
          }
        },
        assignments: {
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
                role: true
              }
            }
          }
        }
      },
      orderBy: [{ isSystem: "desc" }, { name: "asc" }]
    });
  },

  async getTenantRole(session: RequestSession, roleId: string) {
    await this.ensureTenantRoles(session.tenant.id, session.user.id);
    const role = await db.tenantRole.findFirst({
      where: { id: roleId, tenantId: session.tenant.id },
      include: {
        permissions: { include: { permission: true } },
        assignments: { include: { user: { select: { id: true, fullName: true, email: true, role: true } } } }
      }
    });
    if (!role) throw new Error("Tenant role not found.");
    return role;
  },

  async createTenantRole(session: RequestSession, input: CreateTenantRoleInput) {
    const existing = await db.tenantRole.findFirst({
      where: {
        tenantId: session.tenant.id,
        key: input.key
      }
    });

    if (existing) {
      throw new Error("A tenant role with this key already exists.");
    }

    const created = await db.tenantRole.create({
      data: {
        tenantId: session.tenant.id,
        key: input.key,
        name: input.name,
        description: input.description,
        isSystem: false,
        createdBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "permissions.role.create",
        entityType: "tenant_role",
        entityId: created.id,
        payload: JSON.stringify({ key: created.key })
      }
    });

    await notificationsService.createForUsers({
      tenantId: session.tenant.id,
      userIds: [session.user.id],
      title: "Tenant role created",
      body: `${created.name} is ready for permission and user assignment.`,
      type: "SUCCESS",
      category: "ADMIN",
      actionLabel: "Review permissions",
      actionUrl: "/workspace/permissions",
      sourceType: "tenant_role",
      sourceId: created.id,
      createdBy: session.user.id
    });

    return created;
  },

  async updateTenantRole(session: RequestSession, roleId: string, input: UpdateTenantRoleInput) {
    const existing = await db.tenantRole.findFirst({
      where: { id: roleId, tenantId: session.tenant.id }
    });
    if (!existing) throw new Error("Tenant role not found.");
    if (existing.isSystem) throw new Error("System roles cannot be modified.");

    const updated = await db.tenantRole.update({
      where: { id: existing.id },
      data: {
        name: input.name ?? existing.name,
        description: input.description ?? existing.description
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "permissions.role.update",
        entityType: "tenant_role",
        entityId: updated.id,
        payload: JSON.stringify({ name: updated.name })
      }
    });

    return updated;
  },

  async deleteTenantRole(session: RequestSession, roleId: string) {
    const existing = await db.tenantRole.findFirst({
      where: { id: roleId, tenantId: session.tenant.id }
    });
    if (!existing) throw new Error("Tenant role not found.");
    if (existing.isSystem) throw new Error("System roles cannot be deleted.");

    await prisma.$transaction(async (tx) => {
      await (tx as any).tenantRolePermission.deleteMany({ where: { tenantRoleId: existing.id } });
      await (tx as any).userTenantRole.deleteMany({ where: { tenantRoleId: existing.id } });
      await (tx as any).tenantRole.delete({ where: { id: existing.id } });
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "permissions.role.delete",
        entityType: "tenant_role",
        entityId: existing.id,
        payload: JSON.stringify({ key: existing.key, name: existing.name })
      }
    });

    return { deleted: true };
  },

  async assignRolePermissions(
    session: RequestSession,
    tenantRoleId: string,
    input: AssignRolePermissionsInput
  ) {
    await this.ensurePermissionCatalog();

    const role = await db.tenantRole.findFirst({
      where: {
        id: tenantRoleId,
        tenantId: session.tenant.id
      }
    });

    if (!role) {
      throw new Error("Tenant role not found.");
    }

    const permissions = await db.permissionDefinition.findMany({
      where: {
        key: {
          in: input.permissionKeys
        }
      }
    });

    if (permissions.length !== input.permissionKeys.length) {
      throw new Error("One or more permissions do not exist.");
    }

    await prisma.$transaction(async (tx) => {
      await (tx as any).tenantRolePermission.deleteMany({
        where: {
          tenantRoleId: role.id
        }
      });

      if (permissions.length) {
        await (tx as any).tenantRolePermission.createMany({
          data: permissions.map((permission: any) => ({
            tenantRoleId: role.id,
            permissionId: permission.id
          }))
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "permissions.role.assign_permissions",
          entityType: "tenant_role",
          entityId: role.id,
          payload: JSON.stringify({
            permissionKeys: input.permissionKeys
          })
        }
      });
    });

    return this.listTenantRoles(session);
  },

  async assignUserRole(session: RequestSession, tenantRoleId: string, userId: string) {
    const [role, user] = await Promise.all([
      db.tenantRole.findFirst({
        where: {
          id: tenantRoleId,
          tenantId: session.tenant.id
        }
      }),
      db.user.findFirst({
        where: {
          id: userId,
          tenantId: session.tenant.id
        }
      })
    ]);

    if (!role) {
      throw new Error("Tenant role not found.");
    }

    if (!user) {
      throw new Error("User not found.");
    }

    await db.userTenantRole.upsert({
      where: {
        userId_tenantRoleId: {
          userId: user.id,
          tenantRoleId: role.id
        }
      },
      update: {},
      create: {
        tenantId: session.tenant.id,
        userId: user.id,
        tenantRoleId: role.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "permissions.role.assign_user",
        entityType: "tenant_role",
        entityId: role.id,
        payload: JSON.stringify({
          userId: user.id
        })
      }
    });

    await notificationsService.createForUsers({
      tenantId: session.tenant.id,
      userIds: [user.id],
      title: "New workspace role assigned",
      body: `You were assigned to the ${role.name} tenant role in ${session.tenant.name}.`,
      type: "INFO",
      category: "ADMIN",
      actionLabel: "Open workspace",
      actionUrl: "/workspace/permissions",
      sourceType: "tenant_role",
      sourceId: role.id,
      createdBy: session.user.id
    });

    return this.listTenantRoles(session);
  },

  async removeUserRole(session: RequestSession, tenantRoleId: string, userId: string) {
    const existing = await db.userTenantRole.findFirst({
      where: {
        userId,
        tenantId: session.tenant.id,
        tenantRoleId
      }
    });

    if (!existing) {
      throw new Error("Role assignment not found.");
    }

    await db.userTenantRole.delete({
      where: {
        id: existing.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "permissions.role.remove_user",
        entityType: "tenant_role",
        entityId: tenantRoleId,
        payload: JSON.stringify({
          userId
        })
      }
    });

    return this.listTenantRoles(session);
  },

  async checkPermissions(session: RequestSession, input: CheckPermissionsInput) {
    const granted = new Set(session.permissions);
    const results = input.permissionKeys.map((key) => ({
      key,
      granted: granted.has(key)
    }));
    return {
      allGranted: results.every((r) => r.granted),
      results
    };
  },

  async resolveEffectivePermissions(tenantId: string, userId: string, role: UserRole) {
    await this.ensurePermissionCatalog();

    const assignments = await db.userTenantRole.findMany({
      where: {
        tenantId,
        userId
      },
      include: {
        tenantRole: {
          include: {
            permissions: {
              include: {
                permission: true
              }
            }
          }
        }
      }
    });

    const effectivePermissionKeys = new Set(this.getDefaultPermissionsForRole(role));
    const tenantRoles = assignments.map((assignment: any) => {
      for (const permissionLink of assignment.tenantRole.permissions ?? []) {
        effectivePermissionKeys.add(permissionLink.permission.key);
      }

      return {
        id: assignment.tenantRole.id,
        key: assignment.tenantRole.key,
        name: assignment.tenantRole.name,
        isSystem: assignment.tenantRole.isSystem
      };
    });

    return {
      permissions: Array.from(effectivePermissionKeys).sort(),
      tenantRoles
    };
  }
};
