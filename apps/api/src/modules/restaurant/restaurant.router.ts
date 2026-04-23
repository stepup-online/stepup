import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  addRestaurantOrderItemSchema,
  collectRestaurantPaymentSchema,
  createRestaurantMenuItemSchema,
  createRestaurantOrderSchema,
  createRestaurantTableSchema,
  updateRestaurantOrderStatusSchema
} from "./restaurant.schema";
import { restaurantService } from "./restaurant.service";

export async function restaurantRouter(server: FastifyInstance) {
  server.get("/api/v1/restaurant/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await restaurantService.getOpsQueue(request.session!));
  });

  server.get("/api/v1/restaurant/tables", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await restaurantService.listTables(request.session!));
  });

  server.get("/api/v1/restaurant/menu-items", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await restaurantService.listMenuItems(request.session!));
  });

  server.get("/api/v1/restaurant/orders", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await restaurantService.listOrders(request.session!));
  });

  server.get("/api/v1/restaurant/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await restaurantService.getSummary(request.session!));
  });

  server.get("/api/v1/restaurant/settlement-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await restaurantService.getSettlementQueue(request.session!));
  });

  server.get("/api/v1/restaurant/orders/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await restaurantService.getOrderReadiness(
          request.session!,
          String((request.params as { id?: string }).id ?? "")
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load restaurant order readiness.";
      return reply.code(message === "Restaurant order not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/restaurant/tables", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createRestaurantTableSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid restaurant table payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.code(201).send(await restaurantService.createTable(request.session!, parsed.data));
  });

  server.post("/api/v1/restaurant/menu-items", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createRestaurantMenuItemSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid restaurant menu item payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.code(201).send(await restaurantService.createMenuItem(request.session!, parsed.data));
  });

  server.post("/api/v1/restaurant/orders", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createRestaurantOrderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid restaurant order payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await restaurantService.createOrder(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create restaurant order.";
      return reply.code(message === "Restaurant table not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/restaurant/orders/:id/items", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = addRestaurantOrderItemSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid restaurant order-item payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await restaurantService.addOrderItem(
          request.session!,
          String((request.params as { id?: string }).id ?? ""),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to add restaurant order item.";
      return reply
        .code(
          message === "Restaurant order not found." || message === "Restaurant menu item not found."
            ? 404
            : 409
        )
        .send({ message });
    }
  });

  server.patch("/api/v1/restaurant/orders/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateRestaurantOrderStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid restaurant order status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await restaurantService.updateOrderStatus(
          request.session!,
          String((request.params as { id?: string }).id ?? ""),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update restaurant order.";
      return reply.code(message === "Restaurant order not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/restaurant/orders/:id/collect-payment", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = collectRestaurantPaymentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid restaurant payment payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await restaurantService.collectPayment(
          request.session!,
          String((request.params as { id?: string }).id ?? ""),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to collect restaurant payment.";
      return reply.code(message === "Restaurant order not found." ? 404 : 409).send({ message });
    }
  });
}
