import { UserRole } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { requireRole, requireSession } from "../../plugins/auth";
import {
  createLeaveHolidaySchema,
  createLeavePolicySchema,
  createLeaveRequestSchema,
  leaveExportQuerySchema,
  updateLeaveRequestSchema
} from "./leave.schema";
import { leaveService } from "./leave.service";

export async function leaveRouter(server: FastifyInstance) {
  server.get("/api/v1/leave", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const query = request.query as { status?: string };
    return reply.send(await leaveService.listOverview(request.session!, query));
  });

  server.get("/api/v1/leave/report", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const query = request.query as { status?: string };
    return reply.send(await leaveService.getReport(request.session!, query));
  });

  server.get("/api/v1/leave/pending-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await leaveService.getPendingQueue(request.session!));
  });

  server.get("/api/v1/leave/balances", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await leaveService.getBalances(request.session!));
  });

  server.get("/api/v1/leave/payroll-sync", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await leaveService.getPayrollSync(request.session!));
  });

  server.get("/api/v1/leave/holidays", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await leaveService.listHolidays(request.session!));
  });

  server.get("/api/v1/leave/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = leaveExportQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid leave export query.", errors: parsed.error.flatten().fieldErrors });
    }
    const query = request.query as { status?: string };
    const content = await leaveService.exportOverview(request.session!, query, parsed.data);
    return reply
      .header("content-type", parsed.data.format === "json" ? "application/json; charset=utf-8" : "text/plain; charset=utf-8")
      .header("content-disposition", `attachment; filename="stepup-leave.${parsed.data.format}"`)
      .send(content);
  });

  server.post("/api/v1/leave/policies", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = createLeavePolicySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid leave policy payload.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.code(201).send(await leaveService.createPolicy(request.session!, parsed.data));
  });

  server.post("/api/v1/leave/holidays", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = createLeaveHolidaySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid leave holiday payload.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.code(201).send(await leaveService.createHoliday(request.session!, parsed.data));
  });

  server.delete("/api/v1/leave/policies/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    try {
      await leaveService.deletePolicy(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete leave policy.";
      return reply.code(message === "Leave policy not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/leave/holidays/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    try {
      await leaveService.deleteHoliday(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete leave holiday.";
      return reply.code(message === "Leave holiday not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/leave/requests", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createLeaveRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid leave request payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await leaveService.createRequest(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create leave request.";
      const code =
        message === "Employee not found for this tenant." || message === "Leave policy not found for this tenant."
          ? 404
          : 409;
      return reply.code(code).send({ message });
    }
  });

  server.put("/api/v1/leave/requests/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateLeaveRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid leave request update.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await leaveService.updateRequest(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update leave request.";
      return reply.code(message === "Leave request not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/leave/requests/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    try {
      await leaveService.deleteRequest(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete leave request.";
      return reply.code(message === "Leave request not found." ? 404 : 409).send({ message });
    }
  });
}
