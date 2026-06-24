import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type { CreateGymCheckInInput, CreateGymInvoiceInput, CreateGymInventoryInput, CreateGymMemberInput, CreateGymPlanInput, CreateGymSessionInput, UpdateGymMemberInput, UpdateGymPlanInput } from "./gym.schema";

function daysUntil(value: Date | string | null | undefined) {
  if (!value) {
    return null;
  }

  const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Math.floor((time - Date.now()) / (1000 * 60 * 60 * 24));
}

function getMemberReadiness(member: any) {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const daysToExpiry = daysUntil(member.expiryDate);
  const latestCheckIn = Array.isArray(member.checkIns) ? member.checkIns[0] : null;

  if (!member.planId) {
    blockers.push("Member is not assigned to a membership plan.");
  }

  if (!member.phone?.trim() && !member.email?.trim()) {
    warnings.push("Member contact details are missing.");
  }

  if (daysToExpiry !== null && daysToExpiry < 0) {
    blockers.push("Membership is expired.");
  } else if (daysToExpiry !== null && daysToExpiry <= 7) {
    warnings.push("Membership is expiring within 7 days.");
  }

  if (!latestCheckIn) {
    warnings.push("No check-in history has been recorded yet.");
  }

  return {
    member: {
      id: member.id,
      fullName: member.fullName,
      membershipId: member.membershipId,
      status: member.status,
      expiryDate: member.expiryDate,
      planId: member.planId ?? null
    },
    blockers,
    warnings,
    recommendedAction:
      blockers.length > 0
        ? "renew_or_fix_membership"
        : daysToExpiry !== null && daysToExpiry <= 7
          ? "renew_membership"
          : !latestCheckIn
            ? "record_first_checkin"
            : "monitor_member",
    metrics: {
      daysToExpiry,
      hasContact: Boolean(member.phone?.trim() || member.email?.trim()),
      hasCheckIns: Boolean(latestCheckIn)
    }
  };
}

export const gymService = {
  async listPlans(session: RequestSession) {
    return prisma.gymPlan.findMany({ where: { tenantId: session.tenant.id }, orderBy: { updatedAt: "desc" } });
  },
  async listMembers(session: RequestSession) {
    return prisma.gymMember.findMany({
      where: { tenantId: session.tenant.id },
      include: { plan: true, checkIns: { orderBy: { checkedInAt: "desc" }, take: 5 } },
      orderBy: { updatedAt: "desc" }
    });
  },
  async getSummary(session: RequestSession) {
    const today = new Date();
    const expiryThreshold = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);

    const [plans, totalMembers, activeMembers, expiringSoon] = await Promise.all([
      prisma.gymPlan.count({ where: { tenantId: session.tenant.id } }),
      prisma.gymMember.count({ where: { tenantId: session.tenant.id } }),
      prisma.gymMember.count({ where: { tenantId: session.tenant.id, status: "ACTIVE" } }),
      prisma.gymMember.count({
        where: {
          tenantId: session.tenant.id,
          expiryDate: { lte: expiryThreshold }
        }
      })
    ]);

    return {
      totalPlans: plans,
      totalMembers,
      activeMembers,
      expiringSoon
    };
  },
  async getOpsQueue(session: RequestSession) {
    const [plans, members] = await Promise.all([
      prisma.gymPlan.findMany({ where: { tenantId: session.tenant.id }, orderBy: { updatedAt: "desc" } }),
      prisma.gymMember.findMany({
        where: { tenantId: session.tenant.id },
        include: { plan: true, checkIns: { orderBy: { checkedInAt: "desc" }, take: 5 } },
        orderBy: { updatedAt: "desc" }
      })
    ]);

    const planItems = plans
      .map((plan: any) => {
        const reasons: string[] = [];
        if (plan.price <= 0) {
          reasons.push("Plan price is not configured.");
        }
        if (plan.durationDays <= 0) {
          reasons.push("Plan duration is invalid.");
        }
        if (!reasons.length) {
          return null;
        }
        return {
          id: plan.id,
          kind: "plan",
          title: plan.name,
          priority: "medium",
          reasons,
          recommendedAction: "complete_plan_setup",
          updatedAt: plan.updatedAt
        };
      })
      .filter(Boolean);

    const memberItems = members
      .map((member: any) => {
        const readiness = getMemberReadiness(member);
        const reasons = [...readiness.blockers, ...readiness.warnings];
        if (!reasons.length) {
          return null;
        }
        return {
          id: member.id,
          kind: "member",
          title: member.fullName,
          priority:
            readiness.blockers.length > 0
              ? "critical"
              : readiness.metrics.daysToExpiry !== null && readiness.metrics.daysToExpiry <= 7
                ? "high"
                : "medium",
          reasons,
          recommendedAction: readiness.recommendedAction,
          updatedAt: member.updatedAt
        };
      })
      .filter(Boolean);

    const items = [...planItems, ...memberItems].sort(
      (left: any, right: any) => +new Date(right.updatedAt) - +new Date(left.updatedAt)
    );

    return {
      summary: {
        total: items.length,
        critical: items.filter((item: any) => item.priority === "critical").length,
        high: items.filter((item: any) => item.priority === "high").length,
        medium: items.filter((item: any) => item.priority === "medium").length
      },
      items
    };
  },
  async getMemberReadiness(session: RequestSession, memberId: string) {
    const member = await prisma.gymMember.findFirst({
      where: { id: memberId, tenantId: session.tenant.id },
      include: { plan: true, checkIns: { orderBy: { checkedInAt: "desc" }, take: 5 } }
    });

    if (!member) {
      throw new Error("Gym member not found.");
    }

    return getMemberReadiness(member);
  },
  async createPlan(session: RequestSession, input: CreateGymPlanInput) {
    const created = await prisma.gymPlan.create({ data: { tenantId: session.tenant.id, createdBy: session.user.id, ...input } });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "gym.plan.create", entityType: "gym_plan", entityId: created.id } });
    return created;
  },
  async createMember(session: RequestSession, input: CreateGymMemberInput) {
    if (input.planId) {
      const plan = await prisma.gymPlan.findFirst({
        where: { id: input.planId, tenantId: session.tenant.id }
      });
      if (!plan) {
        throw new Error("Gym plan not found.");
      }
    }

    const created = await prisma.gymMember.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        fullName: input.fullName,
        phone: input.phone,
        email: input.email,
        membershipId: input.membershipId,
        planId: input.planId,
        expiryDate: input.expiryDate ? new Date(input.expiryDate) : undefined,
        notes: input.notes
      }
    });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "gym.member.create", entityType: "gym_member", entityId: created.id } });
    return created;
  },
  async checkIn(session: RequestSession, input: CreateGymCheckInInput) {
    const member = await prisma.gymMember.findFirst({
      where: { id: input.memberId, tenantId: session.tenant.id },
      include: { plan: true, checkIns: { orderBy: { checkedInAt: "desc" }, take: 5 } }
    });
    if (!member) throw new Error("Gym member not found.");
    const readiness = getMemberReadiness(member);
    if (readiness.blockers.length > 0) {
      throw new Error(readiness.blockers[0]!);
    }
    const created = await prisma.gymCheckIn.create({ data: { tenantId: session.tenant.id, memberId: member.id, notes: input.notes, createdBy: session.user.id } });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "gym.checkin.create", entityType: "gym_checkin", entityId: created.id } });
    return created;
  },
  async getPlanById(session: RequestSession, planId: string) {
    const plan = await prisma.gymPlan.findFirst({ where: { id: planId, tenantId: session.tenant.id } });
    if (!plan) throw new Error("Gym plan not found.");
    return plan;
  },
  async getMemberById(session: RequestSession, memberId: string) {
    const member = await prisma.gymMember.findFirst({
      where: { id: memberId, tenantId: session.tenant.id },
      include: { plan: true, checkIns: { orderBy: { checkedInAt: "desc" }, take: 5 } }
    });
    if (!member) throw new Error("Gym member not found.");
    return member;
  },
  async updatePlan(session: RequestSession, planId: string, input: UpdateGymPlanInput) {
    const plan = await prisma.gymPlan.findFirst({ where: { id: planId, tenantId: session.tenant.id } });
    if (!plan) throw new Error("Gym plan not found.");
    const updated = await prisma.gymPlan.update({
      where: { id: plan.id },
      data: { ...input, updatedAt: new Date() }
    });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "gym.plan.update", entityType: "gym_plan", entityId: updated.id, payload: JSON.stringify(input) } });
    return updated;
  },
  async updateMember(session: RequestSession, memberId: string, input: UpdateGymMemberInput) {
    const member = await prisma.gymMember.findFirst({ where: { id: memberId, tenantId: session.tenant.id } });
    if (!member) throw new Error("Gym member not found.");
    if (input.planId) {
      const plan = await prisma.gymPlan.findFirst({ where: { id: input.planId, tenantId: session.tenant.id } });
      if (!plan) throw new Error("Gym plan not found.");
    }
    const updated = await prisma.gymMember.update({
      where: { id: member.id },
      data: {
        fullName: input.fullName ?? member.fullName,
        phone: input.phone === null ? null : input.phone ?? member.phone,
        email: input.email === null ? null : input.email ?? member.email,
        membershipId: input.membershipId ?? member.membershipId,
        planId: input.planId === null ? null : input.planId ?? member.planId,
        expiryDate: input.expiryDate === null ? null : input.expiryDate ? new Date(input.expiryDate) : member.expiryDate,
        notes: input.notes === null ? null : input.notes ?? member.notes,
        status: input.status ?? member.status,
        updatedAt: new Date()
      },
      include: { plan: true, checkIns: { orderBy: { checkedInAt: "desc" }, take: 5 } }
    });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "gym.member.update", entityType: "gym_member", entityId: updated.id, payload: JSON.stringify(input) } });
    return updated;
  },
  async deletePlan(session: RequestSession, planId: string) {
    const plan = await prisma.gymPlan.findFirst({ where: { id: planId, tenantId: session.tenant.id } });
    if (!plan) throw new Error("Gym plan not found.");
    await prisma.gymPlan.delete({ where: { id: plan.id } });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "gym.plan.delete", entityType: "gym_plan", entityId: planId } });
    return { id: planId, deleted: true };
  },
  async deleteMember(session: RequestSession, memberId: string) {
    const member = await prisma.gymMember.findFirst({ where: { id: memberId, tenantId: session.tenant.id } });
    if (!member) throw new Error("Gym member not found.");
    await prisma.gymMember.delete({ where: { id: member.id } });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "gym.member.delete", entityType: "gym_member", entityId: memberId } });
    return { id: memberId, deleted: true };
  },
  async duplicatePlan(session: RequestSession, planId: string) {
    const plan = await prisma.gymPlan.findFirst({ where: { id: planId, tenantId: session.tenant.id } });
    if (!plan) throw new Error("Gym plan not found.");
    const created = await prisma.gymPlan.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        name: `${plan.name} (Copy)`,
        durationDays: plan.durationDays,
        price: plan.price,
        status: plan.status
      }
    });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "gym.plan.duplicate", entityType: "gym_plan", entityId: created.id } });
    return created;
  },
  async duplicateMember(session: RequestSession, memberId: string) {
    const member = await prisma.gymMember.findFirst({ where: { id: memberId, tenantId: session.tenant.id } });
    if (!member) throw new Error("Gym member not found.");
    const created = await prisma.gymMember.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        fullName: `${member.fullName} (Copy)`,
        phone: member.phone,
        email: member.email,
        membershipId: `${member.membershipId}-copy`,
        planId: member.planId,
        expiryDate: member.expiryDate,
        notes: member.notes,
        status: member.status
      }
    });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "gym.member.duplicate", entityType: "gym_member", entityId: created.id } });
    return created;
  },
  async exportData(session: RequestSession, format: "json" | "txt") {
    const [plans, members] = await Promise.all([
      prisma.gymPlan.findMany({ where: { tenantId: session.tenant.id }, orderBy: { updatedAt: "desc" } }),
      prisma.gymMember.findMany({
        where: { tenantId: session.tenant.id },
        include: { plan: true, checkIns: { orderBy: { checkedInAt: "desc" }, take: 5 } },
        orderBy: { updatedAt: "desc" }
      })
    ]);
    const payload = { plans, members, exportedAt: new Date().toISOString() };
    if (format === "json") {
      return { filename: `stepup-gym-export.json`, payload: JSON.stringify(payload, null, 2) };
    }
    const lines: string[] = [`StepUp Gym Export — ${new Date().toISOString()}`, `Plans: ${plans.length}`, `Members: ${members.length}`, ""];
    lines.push("--- Plans ---");
    for (const p of plans) {
      lines.push(`${p.name} | ${p.durationDays} days | ₹${p.price} | ${p.status}`);
    }
    lines.push("", "--- Members ---");
    for (const m of members) {
      lines.push(`${m.fullName} | ${m.membershipId} | ${m.status} | Plan: ${m.plan?.name ?? "None"}`);
    }
    return { filename: `stepup-gym-export.txt`, payload: lines.join("\n") };
  },
  async listInvoices(session: RequestSession) {
    return prisma.invoice.findMany({
      where: { tenantId: session.tenant.id, notes: { contains: "gym" } },
      include: { items: true },
      orderBy: { issuedAt: "desc" }
    });
  },
  async createInvoice(session: RequestSession, input: CreateGymInvoiceInput) {
    const subtotal = input.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    const created = await prisma.invoice.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        invoiceNumber: `GYM-${Date.now()}`,
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        totalAmount: input.totalAmount || subtotal,
        subtotal: input.totalAmount || subtotal,
        notes: input.notes ? `${input.notes} | gym` : "gym",
        status: "DRAFT",
        items: {
          create: input.items.map((item) => ({
            tenantId: session.tenant.id,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            lineTotal: item.quantity * item.unitPrice
          }))
        }
      },
      include: { items: true }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "gym.invoice.create",
        entityType: "invoice",
        entityId: created.id
      }
    });
    return created;
  },
  async listInventory(session: RequestSession) {
    return prisma.inventoryItem.findMany({
      where: { tenantId: session.tenant.id, category: { startsWith: "GYM" } },
      orderBy: { updatedAt: "desc" }
    });
  },
  async createInventory(session: RequestSession, input: CreateGymInventoryInput) {
    const created = await prisma.inventoryItem.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        ...input
      }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "gym.inventory.create",
        entityType: "inventory_item",
        entityId: created.id
      }
    });
    return created;
  },
  async listSessions(session: RequestSession) {
    return prisma.calendarEvent.findMany({
      where: { tenantId: session.tenant.id, calendarName: "Gym Schedule" },
      orderBy: { startAt: "asc" }
    });
  },
  async createSession(session: RequestSession, input: CreateGymSessionInput) {
    const created = await prisma.calendarEvent.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        calendarName: "Gym Schedule",
        title: input.title,
        description: input.description,
        startAt: new Date(input.startAt),
        endAt: new Date(input.endAt),
        location: input.location,
        attendees: input.memberIds ? JSON.stringify(input.memberIds) : undefined
      }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "gym.session.create",
        entityType: "calendar_event",
        entityId: created.id
      }
    });
    return created;
  }
};
