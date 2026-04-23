import { PrismaClient } from "@prisma/client";
import type { RequestSession } from "../../types/fastify";
import type { CreateStoreOrderInput, CreateStoreProductInput, UpdateStoreOrderStatusInput, UpdateStoreProductInput } from "./store.schema";

const prisma = new PrismaClient();
const db = prisma as any;

export const storeService = {
  async listProducts(session: RequestSession) {
    const products = await db.storeProduct.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: { createdAt: "desc" }
    });
    return products;
  },

  async createProduct(session: RequestSession, input: CreateStoreProductInput) {
    const created = await db.storeProduct.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        description: input.description ?? "",
        price: input.price,
        currency: input.currency,
        inventoryCount: input.inventoryCount,
        status: input.status,
        createdBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "store.product.create",
        entityType: "store_product",
        entityId: created.id,
        payload: JSON.stringify({ name: created.name })
      }
    });

    return created;
  },

  async updateProduct(session: RequestSession, productId: string, input: UpdateStoreProductInput) {
    const product = await db.storeProduct.findFirst({
      where: { id: productId, tenantId: session.tenant.id }
    });

    if (!product) {
      throw new Error("Product not found.");
    }

    const updated = await db.storeProduct.update({
      where: { id: product.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.price !== undefined ? { price: input.price } : {}),
        ...(input.currency !== undefined ? { currency: input.currency } : {}),
        ...(input.inventoryCount !== undefined ? { inventoryCount: input.inventoryCount } : {}),
        ...(input.status !== undefined ? { status: input.status } : {})
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "store.product.update",
        entityType: "store_product",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    return updated;
  },

  async deleteProduct(session: RequestSession, productId: string) {
    const product = await db.storeProduct.findFirst({
      where: { id: productId, tenantId: session.tenant.id }
    });

    if (!product) {
      throw new Error("Product not found.");
    }

    await db.storeProduct.delete({
      where: { id: product.id }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "store.product.delete",
        entityType: "store_product",
        entityId: product.id,
        payload: JSON.stringify({ name: product.name })
      }
    });

    return { deleted: true };
  },

  async listOrders(session: RequestSession) {
    const orders = await db.storeOrder.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        items: {
          include: {
            product: true
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });
    return orders;
  },

  async createOrder(session: RequestSession, input: CreateStoreOrderInput) {
    // Basic inventory check and calculation
    let totalAmount = 0;
    const currency = "USD"; // Simplification for MVP

    const itemCreates = [];

    for (const item of input.items) {
      const product = await db.storeProduct.findFirst({
        where: { id: item.productId, tenantId: session.tenant.id }
      });

      if (!product) {
        throw new Error(`Product ${item.productId} not found.`);
      }

      if (product.inventoryCount < item.quantity) {
        throw new Error(`Insufficient inventory for product ${product.name}.`);
      }

      totalAmount += product.price * item.quantity;
      itemCreates.push({
        productId: product.id,
        quantity: item.quantity,
        unitPrice: product.price
      });

      // Update inventory (naive approach for MVP)
      await db.storeProduct.update({
        where: { id: product.id },
        data: { inventoryCount: product.inventoryCount - item.quantity }
      });
    }

    const created = await db.storeOrder.create({
      data: {
        tenantId: session.tenant.id,
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        totalAmount,
        currency,
        status: input.status,
        items: {
          create: itemCreates
        }
      },
      include: {
        items: true
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "store.order.create",
        entityType: "store_order",
        entityId: created.id,
        payload: JSON.stringify({ customer: created.customerEmail, total: created.totalAmount })
      }
    });

    return created;
  },

  async updateOrderStatus(session: RequestSession, orderId: string, input: UpdateStoreOrderStatusInput) {
    const order = await db.storeOrder.findFirst({
      where: { id: orderId, tenantId: session.tenant.id }
    });

    if (!order) {
      throw new Error("Order not found.");
    }

    const updated = await db.storeOrder.update({
      where: { id: order.id },
      data: {
        status: input.status
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "store.order.status",
        entityType: "store_order",
        entityId: updated.id,
        payload: JSON.stringify({ status: updated.status })
      }
    });

    return updated;
  }
};
