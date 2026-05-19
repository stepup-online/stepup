import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type {
  AddRestaurantOrderItemInput,
  CollectRestaurantPaymentInput,
  CreateRestaurantMenuItemInput,
  CreateRestaurantOrderInput,
  CreateRestaurantTableInput,
  UpdateRestaurantOrderStatusInput,
} from "./restaurant.schema";

function getOrderReadiness(order: any) {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const items = Array.isArray(order.orderItems) ? order.orderItems : [];

  if (!order.table) {
    blockers.push("Order is not assigned to a table.");
  }

  if (items.length === 0) {
    blockers.push("Order does not have any items yet.");
  }

  if (!order.guestName?.trim()) {
    warnings.push("Guest name is missing.");
  }

  if (!order.subtotal || order.subtotal <= 0) {
    warnings.push("Order subtotal is not configured.");
  }

  if (order.status === "SERVED" && order.paymentStatus === "UNPAID") {
    warnings.push("Served orders should be moved toward payment collection.");
  }

  if (order.status === "SERVED" && order.paymentStatus === "PARTIAL") {
    warnings.push("Served order still has a partial payment outstanding.");
  }

  if (order.status === "CLOSED" && order.paymentStatus !== "PAID") {
    blockers.push("Closed orders must be marked as paid.");
  }

  return {
    order: {
      id: order.id,
      orderNo: order.orderNo,
      status: order.status,
      paymentStatus: order.paymentStatus,
      tableNumber: order.table?.tableNumber ?? null,
      guestName: order.guestName ?? null,
    },
    blockers,
    warnings,
    recommendedAction:
      blockers.length > 0
        ? "fix_order_blockers"
        : order.status === "OPEN"
          ? "send_to_kot"
          : order.status === "SERVED"
            ? "collect_payment"
            : "monitor_service",
    metrics: {
      itemCount: items.length,
      subtotal: order.subtotal ?? 0,
      hasGuestName: Boolean(order.guestName?.trim()),
      isPaid: order.paymentStatus === "PAID",
    },
  };
}

async function recalculateOrderTotal(orderId: string) {
  const orderItems = await prisma.restaurantOrderItem.findMany({
    where: { orderId },
  });
  const subtotal = orderItems.reduce(
    (sum: number, item: any) => sum + Number(item.lineTotal ?? 0),
    0,
  );
  return prisma.restaurantOrder.update({
    where: { id: orderId },
    data: { subtotal },
    include: {
      table: true,
      orderItems: {
        include: { menuItem: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
}

export const restaurantService = {
  async listTables(session: RequestSession) {
    return prisma.restaurantTable.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        orders: {
          orderBy: { updatedAt: "desc" },
          take: 5,
        },
      },
      orderBy: { tableNumber: "asc" },
    });
  },

  async listMenuItems(session: RequestSession) {
    return prisma.restaurantMenuItem.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: [{ isAvailable: "desc" }, { updatedAt: "desc" }],
    });
  },

  async listOrders(session: RequestSession) {
    return prisma.restaurantOrder.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        table: true,
        orderItems: {
          include: { menuItem: true },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: [{ updatedAt: "desc" }],
    });
  },

  // ⚡ Bolt: Replaced in-memory `.length` on `findMany` results with native database `.count()`
  // to avoid loading entire entity lists into memory and improve API performance.
  async getSummary(session: RequestSession) {
    const [
      totalTables,
      occupiedTables,
      availableMenuItems,
      openOrders,
      pendingSettlement,
    ] = await Promise.all([
      prisma.restaurantTable.count({ where: { tenantId: session.tenant.id } }),
      prisma.restaurantTable.count({
        where: { tenantId: session.tenant.id, status: "OCCUPIED" },
      }),
      prisma.restaurantMenuItem.count({
        where: { tenantId: session.tenant.id, isAvailable: true },
      }),
      prisma.restaurantOrder.count({
        where: {
          tenantId: session.tenant.id,
          status: { in: ["OPEN", "KOT", "SERVED"] },
        },
      }),
      prisma.restaurantOrder.count({
        where: {
          tenantId: session.tenant.id,
          status: { not: "CANCELLED" },
          paymentStatus: { not: "PAID" },
        },
      }),
    ]);

    return {
      totalTables,
      occupiedTables,
      availableMenuItems,
      openOrders,
      pendingSettlement,
    };
  },

  async getOpsQueue(session: RequestSession) {
    const [tables, menuItems, orders] = await Promise.all([
      prisma.restaurantTable.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.restaurantMenuItem.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.restaurantOrder.findMany({
        where: { tenantId: session.tenant.id },
        include: {
          table: true,
          orderItems: { include: { menuItem: true } },
        },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    const tableItems = tables
      .map((table: any) => {
        const reasons: string[] = [];
        if (table.capacity <= 0) {
          reasons.push("Table capacity is invalid.");
        }
        if (!reasons.length) {
          return null;
        }
        return {
          id: table.id,
          kind: "table",
          title: table.tableNumber,
          priority: "medium",
          reasons,
          recommendedAction: "fix_table_setup",
          updatedAt: table.updatedAt,
        };
      })
      .filter(Boolean);

    const menuQueueItems = menuItems
      .map((item: any) => {
        const reasons: string[] = [];
        if (item.price <= 0) {
          reasons.push("Menu item price is not configured.");
        }
        if (!item.isAvailable) {
          reasons.push("Menu item is currently unavailable.");
        }
        if (!reasons.length) {
          return null;
        }
        return {
          id: item.id,
          kind: "menu_item",
          title: item.name,
          priority: item.price <= 0 ? "high" : "medium",
          reasons,
          recommendedAction:
            item.price <= 0 ? "price_menu_item" : "review_availability",
          updatedAt: item.updatedAt,
        };
      })
      .filter(Boolean);

    const orderItems = orders
      .map((order: any) => {
        const readiness = getOrderReadiness(order);
        const reasons = [...readiness.blockers, ...readiness.warnings];
        if (!reasons.length) {
          return null;
        }
        return {
          id: order.id,
          kind: "order",
          title: order.orderNo,
          priority:
            readiness.blockers.length > 0
              ? "critical"
              : order.status === "SERVED" && order.paymentStatus !== "PAID"
                ? "high"
                : "medium",
          reasons,
          recommendedAction: readiness.recommendedAction,
          updatedAt: order.updatedAt,
        };
      })
      .filter(Boolean);

    const items = [...tableItems, ...menuQueueItems, ...orderItems].sort(
      (left: any, right: any) =>
        +new Date(right.updatedAt) - +new Date(left.updatedAt),
    );

    return {
      summary: {
        total: items.length,
        critical: items.filter((item: any) => item.priority === "critical")
          .length,
        high: items.filter((item: any) => item.priority === "high").length,
        medium: items.filter((item: any) => item.priority === "medium").length,
      },
      items,
    };
  },

  async getSettlementQueue(session: RequestSession) {
    const orders = await prisma.restaurantOrder.findMany({
      where: {
        tenantId: session.tenant.id,
        status: { in: ["SERVED", "CLOSED"] },
        paymentStatus: { in: ["UNPAID", "PARTIAL"] },
      },
      include: {
        table: true,
        orderItems: {
          include: { menuItem: true },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    const now = Date.now();
    const items = orders.map((order: any) => {
      const ageHours = Math.max(
        0,
        Math.floor((now - new Date(order.updatedAt).getTime()) / 3600000),
      );
      return {
        id: order.id,
        orderNo: order.orderNo,
        tableNumber: order.table?.tableNumber ?? null,
        guestName: order.guestName ?? null,
        status: order.status,
        paymentStatus: order.paymentStatus,
        subtotal: Number(order.subtotal ?? 0),
        itemCount: Array.isArray(order.orderItems)
          ? order.orderItems.length
          : 0,
        ageHours,
        priority:
          order.status === "CLOSED" || ageHours >= 2
            ? "HIGH"
            : order.paymentStatus === "PARTIAL"
              ? "MEDIUM"
              : "MEDIUM",
        recommendedAction:
          order.paymentStatus === "PARTIAL"
            ? "collect_remaining_balance"
            : "collect_payment",
      };
    });

    return {
      summary: {
        total: items.length,
        high: items.filter((item) => item.priority === "HIGH").length,
        medium: items.filter((item) => item.priority === "MEDIUM").length,
      },
      items,
    };
  },

  async getOrderReadiness(session: RequestSession, orderId: string) {
    const order = await prisma.restaurantOrder.findFirst({
      where: { id: orderId, tenantId: session.tenant.id },
      include: {
        table: true,
        orderItems: {
          include: { menuItem: true },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!order) {
      throw new Error("Restaurant order not found.");
    }

    return getOrderReadiness(order);
  },

  async createTable(
    session: RequestSession,
    input: CreateRestaurantTableInput,
  ) {
    const created = await prisma.restaurantTable.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        ...input,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "restaurant.table.create",
        entityType: "restaurant_table",
        entityId: created.id,
      },
    });

    return created;
  },

  async createMenuItem(
    session: RequestSession,
    input: CreateRestaurantMenuItemInput,
  ) {
    const created = await prisma.restaurantMenuItem.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        ...input,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "restaurant.menu-item.create",
        entityType: "restaurant_menu_item",
        entityId: created.id,
      },
    });

    return created;
  },

  async createOrder(
    session: RequestSession,
    input: CreateRestaurantOrderInput,
  ) {
    const table = await prisma.restaurantTable.findFirst({
      where: { id: input.tableId, tenantId: session.tenant.id },
    });

    if (!table) {
      throw new Error("Restaurant table not found.");
    }

    const created = await prisma.restaurantOrder.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        orderNo: input.orderNo,
        tableId: table.id,
        guestName: input.guestName,
        covers: input.covers,
        notes: input.notes,
      },
      include: {
        table: true,
        orderItems: { include: { menuItem: true } },
      },
    });

    await prisma.restaurantTable.update({
      where: { id: table.id },
      data: { status: "OCCUPIED" },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "restaurant.order.create",
        entityType: "restaurant_order",
        entityId: created.id,
      },
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "restaurant",
      sourceRef: created.id,
      title: `Restaurant order opened: ${created.orderNo}`,
      content: `Order ${created.orderNo} was opened on table ${created.table.tableNumber} for ${created.covers} covers.`,
      tags: ["restaurant", "order", "service"],
    });

    return created;
  },

  async addOrderItem(
    session: RequestSession,
    orderId: string,
    input: AddRestaurantOrderItemInput,
  ) {
    const [order, menuItem] = await Promise.all([
      prisma.restaurantOrder.findFirst({
        where: { id: orderId, tenantId: session.tenant.id },
        include: { table: true },
      }),
      prisma.restaurantMenuItem.findFirst({
        where: { id: input.menuItemId, tenantId: session.tenant.id },
      }),
    ]);

    if (!order) {
      throw new Error("Restaurant order not found.");
    }

    if (!menuItem) {
      throw new Error("Restaurant menu item not found.");
    }

    if (!menuItem.isAvailable) {
      throw new Error("Restaurant menu item is unavailable.");
    }

    const created = await prisma.restaurantOrderItem.create({
      data: {
        tenantId: session.tenant.id,
        orderId: order.id,
        menuItemId: menuItem.id,
        quantity: input.quantity,
        unitPrice: menuItem.price,
        lineTotal: menuItem.price * input.quantity,
        notes: input.notes,
      },
    });

    const updated = await recalculateOrderTotal(order.id);

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "restaurant.order-item.create",
        entityType: "restaurant_order_item",
        entityId: created.id,
        payload: JSON.stringify({
          orderId: order.id,
          menuItemId: menuItem.id,
          quantity: input.quantity,
        }),
      },
    });

    return updated;
  },

  async updateOrderStatus(
    session: RequestSession,
    orderId: string,
    input: UpdateRestaurantOrderStatusInput,
  ) {
    const order = await prisma.restaurantOrder.findFirst({
      where: { id: orderId, tenantId: session.tenant.id },
      include: {
        table: true,
        orderItems: {
          include: { menuItem: true },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!order) {
      throw new Error("Restaurant order not found.");
    }

    const readiness = getOrderReadiness({
      ...order,
      status: input.status,
      paymentStatus: input.paymentStatus ?? order.paymentStatus,
      notes: input.notes ?? order.notes,
    });

    if (
      (input.status === "KOT" ||
        input.status === "SERVED" ||
        input.status === "CLOSED") &&
      readiness.blockers.length > 0
    ) {
      throw new Error(readiness.blockers[0]!);
    }

    const updated = await prisma.restaurantOrder.update({
      where: { id: order.id },
      data: {
        status: input.status,
        paymentStatus: input.paymentStatus ?? order.paymentStatus,
        notes: input.notes ?? order.notes,
      },
      include: {
        table: true,
        orderItems: {
          include: { menuItem: true },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (
      input.status === "OPEN" ||
      input.status === "KOT" ||
      input.status === "SERVED"
    ) {
      await prisma.restaurantTable.update({
        where: { id: order.tableId },
        data: { status: "OCCUPIED" },
      });
    }

    if (input.status === "CLOSED" || input.status === "CANCELLED") {
      await prisma.restaurantTable.update({
        where: { id: order.tableId },
        data: { status: "AVAILABLE" },
      });
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "restaurant.order.update",
        entityType: "restaurant_order",
        entityId: updated.id,
        payload: JSON.stringify({
          status: updated.status,
          paymentStatus: updated.paymentStatus,
        }),
      },
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "restaurant",
      sourceRef: updated.id,
      title: `Restaurant order ${updated.orderNo} moved to ${updated.status}`,
      content: `Order ${updated.orderNo} on table ${updated.table.tableNumber} is now ${updated.status} with payment status ${updated.paymentStatus}.`,
      tags: ["restaurant", "order-status", updated.status.toLowerCase()],
    });

    return updated;
  },

  async collectPayment(
    session: RequestSession,
    orderId: string,
    input: CollectRestaurantPaymentInput,
  ) {
    const order = await prisma.restaurantOrder.findFirst({
      where: { id: orderId, tenantId: session.tenant.id },
      include: {
        table: true,
        orderItems: {
          include: { menuItem: true },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!order) {
      throw new Error("Restaurant order not found.");
    }

    if (order.status === "CANCELLED") {
      throw new Error("Cancelled restaurant orders cannot collect payment.");
    }

    if (!order.subtotal || order.subtotal <= 0) {
      throw new Error("Orders without subtotal cannot collect payment.");
    }

    const updated = await prisma.restaurantOrder.update({
      where: { id: order.id },
      data: {
        paymentStatus: input.paymentStatus,
        notes: input.notes ?? order.notes,
      },
      include: {
        table: true,
        orderItems: {
          include: { menuItem: true },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "restaurant.order.payment_collect",
        entityType: "restaurant_order",
        entityId: updated.id,
        payload: JSON.stringify({ paymentStatus: updated.paymentStatus }),
      },
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "restaurant",
      sourceRef: updated.id,
      title: `Restaurant payment updated for ${updated.orderNo}`,
      content: `Order ${updated.orderNo} on table ${updated.table.tableNumber} now has payment status ${updated.paymentStatus}.`,
      tags: ["restaurant", "payment", updated.paymentStatus.toLowerCase()],
    });

    return updated;
  },
};
