import { UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { prisma } from "../../lib/prisma";
import { notificationsService } from "../notifications/notifications.service";
import type { RequestSession } from "../../types/fastify";
import type { CreateUserInput, UpdateUserInput } from "./users.schema";

const db = prisma as any;

function canManageRole(actorRole: UserRole, targetRole: UserRole) {
  if (actorRole === UserRole.OWNER) {
    return targetRole !== UserRole.OWNER;
  }

  if (actorRole === UserRole.ADMIN) {
    return targetRole === UserRole.USER;
  }

  return false;
}

export const usersService = {
  async listUsers(session: RequestSession) {
    const items = await db.user.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        fullName: true,
        email: true,
        department: true,
        title: true,
        phone: true,
        managerId: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
        manager: {
          select: {
            id: true,
            fullName: true,
            email: true
          }
        },
        tenantRoleLinks: {
          include: {
            tenantRole: {
              select: {
                id: true,
                key: true,
                name: true,
                isSystem: true
              }
            }
          }
        }
      }
    });

    return {
      items: items.map((item: any) => ({
        ...item,
        tenantRoles: item.tenantRoleLinks.map((link: any) => link.tenantRole)
      })),
      meta: {
        total: items.length,
        owners: items.filter((item: any) => item.role === UserRole.OWNER).length,
        admins: items.filter((item: any) => item.role === UserRole.ADMIN).length,
        users: items.filter((item: any) => item.role === UserRole.USER).length
      }
    };
  },

  async createUser(session: RequestSession, input: CreateUserInput) {
    if (!canManageRole(session.user.role, input.role)) {
      throw new Error("Your role cannot create that user level.");
    }

    const existing = await db.user.findUnique({
      where: {
        tenantId_email: {
          tenantId: session.tenant.id,
          email: input.email.toLowerCase()
        }
      }
    });

    if (existing) {
      throw new Error("A user with this email already exists in the workspace.");
    }

    const passwordHash = await bcrypt.hash(input.password, 12);

    const created = await db.user.create({
      data: {
        tenantId: session.tenant.id,
        fullName: input.fullName,
        email: input.email.toLowerCase(),
        passwordHash,
        department: input.department,
        title: input.title,
        phone: input.phone,
        managerId: input.managerId,
        role: input.role
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        department: true,
        title: true,
        phone: true,
        managerId: true,
        role: true,
        isActive: true,
        createdAt: true,
        manager: {
          select: {
            id: true,
            fullName: true,
            email: true
          }
        },
        tenantRoleLinks: {
          include: {
            tenantRole: {
              select: {
                id: true,
                key: true,
                name: true,
                isSystem: true
              }
            }
          }
        }
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "users.create",
        entityType: "user",
        entityId: created.id,
        payload: JSON.stringify({
          email: created.email,
          role: created.role,
          department: created.department,
          title: created.title
        })
      }
    });

    await notificationsService.createForUsers({
      tenantId: session.tenant.id,
      userIds: [created.id],
      title: `Welcome to ${session.tenant.name}`,
      body: `${session.user.fullName} added your account to the workspace. Sign in to review your access and assigned apps.`,
      type: "SUCCESS",
      category: "USERS",
      actionLabel: "Open workspace",
      actionUrl: "/workspace",
      sourceType: "user",
      sourceId: created.id,
      createdBy: session.user.id
    });

    return {
      ...created,
      tenantRoles: created.tenantRoleLinks.map((link: any) => link.tenantRole)
    };
  },

  async updateUser(session: RequestSession, userId: string, input: UpdateUserInput) {
    const existing = await db.user.findFirst({
      where: {
        id: userId,
        tenantId: session.tenant.id
      }
    });

    if (!existing) {
      throw new Error("User not found.");
    }

    if (input.role && !canManageRole(session.user.role, input.role)) {
      throw new Error("Your role cannot assign that user level.");
    }

    if (existing.role === UserRole.OWNER && session.user.role !== UserRole.OWNER) {
      throw new Error("Only the workspace owner can edit an owner account.");
    }

    const updated = await db.user.update({
      where: { id: existing.id },
      data: {
        fullName: input.fullName,
        department: input.department,
        title: input.title,
        phone: input.phone,
        managerId: input.managerId === null ? null : input.managerId,
        role: input.role,
        isActive: input.isActive
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        department: true,
        title: true,
        phone: true,
        managerId: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        updatedAt: true,
        manager: {
          select: {
            id: true,
            fullName: true,
            email: true
          }
        },
        tenantRoleLinks: {
          include: {
            tenantRole: {
              select: {
                id: true,
                key: true,
                name: true,
                isSystem: true
              }
            }
          }
        }
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "users.update",
        entityType: "user",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    return {
      ...updated,
      tenantRoles: updated.tenantRoleLinks.map((link: any) => link.tenantRole)
    };
  }
};
