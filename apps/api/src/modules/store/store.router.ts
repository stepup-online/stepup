import { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { getStoreService } from "./store.service";

export const storeRouter: FastifyPluginAsync = async (server) => {
  server.get(
    "/api/v1/store/products",
    {
      schema: {
        tags: ["Store"],
        summary: "List store products",
        querystring: z.object({
          tenantId: z.string().optional(),
          page: z.coerce.number().min(1).default(1),
          limit: z.coerce.number().min(1).max(100).default(20),
          query: z.string().optional()
        })
      }
    },
    async (request) => {
      const { tenantId, page, limit, query } = request.query as any;
      // In a real app we'd get tenantId from auth context
      const actualTenantId = tenantId || "default-tenant";
      return getStoreService().listProducts({ tenantId: actualTenantId, page, limit, query });
    }
  );

  server.get(
    "/api/v1/store/products/:id",
    {
      schema: {
        tags: ["Store"],
        summary: "Get store product",
        params: z.object({ id: z.string() })
      }
    },
    async (request) => {
      const { id } = request.params as any;
      const { tenantId } = request.query as any;
      const actualTenantId = tenantId || "default-tenant";
      return getStoreService().getProduct(id, actualTenantId);
    }
  );

  server.post(
    "/api/v1/store/products",
    {
      schema: {
        tags: ["Store"],
        summary: "Create store product",
        body: z.object({
          tenantId: z.string().optional(),
          name: z.string(),
          description: z.string().optional(),
          price: z.number().min(0),
          sku: z.string().optional(),
          status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).default("DRAFT")
        })
      }
    },
    async (request) => {
      const payload = request.body as any;
      const tenantId = payload.tenantId || "default-tenant";
      return getStoreService().createProduct(tenantId, payload);
    }
  );

  // Orders
  server.get(
    "/api/v1/store/orders",
    {
      schema: {
        tags: ["Store"],
        summary: "List store orders",
        querystring: z.object({
          tenantId: z.string().optional(),
          page: z.coerce.number().min(1).default(1),
          limit: z.coerce.number().min(1).max(100).default(20)
        })
      }
    },
    async (request) => {
      const { tenantId, page, limit } = request.query as any;
      const actualTenantId = tenantId || "default-tenant";
      return getStoreService().listOrders({ tenantId: actualTenantId, page, limit });
    }
  );

  server.post(
    "/api/v1/store/orders",
    {
      schema: {
        tags: ["Store"],
        summary: "Create store order",
        body: z.object({
          tenantId: z.string().optional(),
          customerEmail: z.string().email().optional(),
          totalAmount: z.number().min(0),
          items: z.array(z.object({
            productId: z.string(),
            quantity: z.number().min(1),
            unitPrice: z.number().min(0)
          }))
        })
      }
    },
    async (request) => {
      const payload = request.body as any;
      const tenantId = payload.tenantId || "default-tenant";
      return getStoreService().createOrder(tenantId, payload);
    }
  );
};
