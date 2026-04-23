import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  appendManufacturingWorkOrderStageSchema,
  createManufacturingWorkOrderSchema,
  createProductionCostingSchema,
  exportManufacturingQuerySchema,
  listManufacturingWorkOrdersQuerySchema,
  recordManufacturingOutputSchema,
  updateManufacturingStageStatusSchema,
  updateManufacturingWorkOrderStatusSchema
} from "./manufacturing.schema";
import { manufacturingService } from "./manufacturing.service";

export async function manufacturingRouter(server: FastifyInstance) {
  server.get("/api/v1/manufacturing/work-orders", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = listManufacturingWorkOrdersQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid manufacturing query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await manufacturingService.listWorkOrders(request.session!, parsed.data));
  });

  server.get("/api/v1/manufacturing/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await manufacturingService.getSummary(request.session!));
  });

  server.get("/api/v1/manufacturing/work-orders/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await manufacturingService.getReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load work order readiness.";
      return reply.code(message === "Manufacturing work order not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/manufacturing/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportManufacturingQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid manufacturing export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await manufacturingService.exportData(request.session!, parsed.data));
  });

  server.post("/api/v1/manufacturing/work-orders", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createManufacturingWorkOrderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid manufacturing work order payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.code(201).send(await manufacturingService.createWorkOrder(request.session!, parsed.data));
  });

  server.post("/api/v1/manufacturing/work-orders/:id/stages", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = appendManufacturingWorkOrderStageSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid manufacturing stage payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(
        await manufacturingService.appendStage(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to append stage.";
      return reply.code(message === "Manufacturing work order not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/manufacturing/work-orders/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateManufacturingWorkOrderStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid manufacturing status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await manufacturingService.updateWorkOrderStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update manufacturing work order.";
      return reply.code(message === "Manufacturing work order not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/manufacturing/stages/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateManufacturingStageStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid manufacturing stage payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await manufacturingService.updateStageStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update manufacturing stage.";
      return reply.code(message === "Manufacturing stage not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/manufacturing/work-orders/:id/output", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = recordManufacturingOutputSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid manufacturing output payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await manufacturingService.recordOutput(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to record manufacturing output.";
      return reply.code(message === "Manufacturing work order not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/manufacturing/work-orders/:id/costing", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createProductionCostingSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid production costing payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await manufacturingService.calculateProductionCost(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to calculate production cost.";
      return reply.code(message === "Manufacturing work order not found." ? 404 : 409).send({ message });
    }
  });
}
