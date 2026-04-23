import { prisma } from "../../lib/prisma";

export class StoreService {
  async listProducts(params: { tenantId: string; page: number; limit: number; query?: string }) {
    const skip = (params.page - 1) * params.limit;
    const where = {
      tenantId: params.tenantId,
      ...(params.query ? { name: { contains: params.query } } : {})
    };

    const [data, total] = await Promise.all([
      prisma.storeProduct.findMany({
        where,
        skip,
        take: params.limit,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.storeProduct.count({ where })
    ]);

    return {
      data,
      meta: {
        total,
        page: params.page,
        limit: params.limit
      }
    };
  }

  async getProduct(id: string, tenantId: string) {
    const product = await prisma.storeProduct.findUnique({
      where: { id }
    });

    if (!product || product.tenantId !== tenantId) {
      throw new Error("Product not found");
    }

    return product;
  }

  async createProduct(tenantId: string, data: { name: string; price: number; description?: string; sku?: string; status?: string }) {
    return prisma.storeProduct.create({
      data: {
        tenantId,
        ...data
      }
    });
  }

  async listOrders(params: { tenantId: string; page: number; limit: number }) {
    const skip = (params.page - 1) * params.limit;
    const where = { tenantId: params.tenantId };

    const [data, total] = await Promise.all([
      prisma.storeOrder.findMany({
        where,
        skip,
        take: params.limit,
        include: {
          items: true
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.storeOrder.count({ where })
    ]);

    return {
      data,
      meta: {
        total,
        page: params.page,
        limit: params.limit
      }
    };
  }

  async createOrder(tenantId: string, data: { customerEmail?: string; totalAmount: number; items: { productId: string; quantity: number; unitPrice: number }[] }) {
    return prisma.storeOrder.create({
      data: {
        tenantId,
        customerEmail: data.customerEmail,
        totalAmount: data.totalAmount,
        status: "PENDING",
        items: {
          create: data.items.map(item => ({
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: item.unitPrice
          }))
        }
      },
      include: {
        items: true
      }
    });
  }
}

let service: StoreService;

export function getStoreService(): StoreService {
  if (!service) {
    service = new StoreService();
  }
  return service;
}
