import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createInventoryItemSchema,
  createInventoryTransferSchema,
  inventoryExecutionSweepSchema,
  exportInventoryQuerySchema,
  inventoryAvailabilityQuerySchema,
  listInventoryItemsQuerySchema,
  listInventoryReplenishmentQuerySchema,
  createStockMovementSchema
} from "./inventory.schema";
import { inventoryService } from "./inventory.service";

export async function inventoryRouter(server: FastifyInstance) {
  server.get("/api/v1/inventory/items", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = listInventoryItemsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid inventory query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await inventoryService.listItems(request.session!, parsed.data));
  });

  server.get("/api/v1/inventory/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await inventoryService.getSummary(request.session!));
  });

  server.get("/api/v1/inventory/warehouses", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await inventoryService.listWarehouses(request.session!));
  });

  server.get("/api/v1/inventory/reorder", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await inventoryService.listReorderItems(request.session!));
  });

  server.get("/api/v1/inventory/replenishment-plan", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = listInventoryReplenishmentQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid replenishment query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await inventoryService.listReplenishmentPlan(request.session!, parsed.data));
  });

  server.get("/api/v1/inventory/execution-drilldown", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await inventoryService.getExecutionDrilldown(request.session!));
  });

  server.post("/api/v1/inventory/execution-sweep", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = inventoryExecutionSweepSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid inventory execution sweep payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await inventoryService.runExecutionSweep(request.session!, parsed.data));
  });

  server.get("/api/v1/inventory/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportInventoryQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid inventory export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await inventoryService.exportData(request.session!, parsed.data));
  });

  server.get("/api/v1/inventory/barcode/:barcode", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await inventoryService.findByBarcode(
          request.session!,
          String((request.params as { barcode: string }).barcode)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to lookup barcode.";
      return reply.code(message === "Barcode not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/inventory/items/:id/availability", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = inventoryAvailabilityQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid inventory availability query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await inventoryService.getAvailability(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to inspect inventory availability.";
      return reply.code(message === "Inventory item not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/inventory/items", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createInventoryItemSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid inventory item payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.code(201).send(await inventoryService.createItem(request.session!, parsed.data));
  });

  server.post("/api/v1/inventory/movements", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createStockMovementSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid stock movement payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await inventoryService.createMovement(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create stock movement.";
      return reply.code(message === "Inventory item not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/inventory/transfers", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createInventoryTransferSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid inventory transfer payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await inventoryService.transferStock(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to transfer stock.";
      return reply.code(
        [
          "Inventory item not found.",
          "Not enough stock to transfer.",
          "Source and target warehouse cannot be the same."
        ].includes(message)
          ? 409
          : 500
      ).send({ message });
    }
  });
}
