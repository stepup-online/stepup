import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createStoreOrderSchema,
  createStoreProductSchema,
  updateStoreOrderStatusSchema,
  updateStoreProductSchema
} from "./store.schema";
import { storeService } from "./store.service";

export async function storeRouter(server: FastifyInstance) {
  server.get("/api/v1/store/products", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await storeService.listProducts(request.session!));
  });

  server.post("/api/v1/store/products", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createStoreProductSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid product payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.code(201).send(await storeService.createProduct(request.session!, parsed.data));
  });

  server.patch("/api/v1/store/products/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateStoreProductSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid product payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await storeService.updateProduct(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update product.";
      return reply.code(message === "Product not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/store/products/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await storeService.deleteProduct(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete product.";
      return reply.code(message === "Product not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/store/orders", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await storeService.listOrders(request.session!));
  });

  server.post("/api/v1/store/orders", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createStoreOrderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid order payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await storeService.createOrder(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create order.";
      return reply.code(409).send({ message });
    }
  });

  server.patch("/api/v1/store/orders/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateStoreOrderStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid order status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await storeService.updateOrderStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update order.";
      return reply.code(message === "Order not found." ? 404 : 409).send({ message });
    }
  });
}
