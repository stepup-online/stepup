import { UserRole } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { requireRole, requireSession } from "../../plugins/auth";
import { createEmployeeSchema, updateEmployeeSchema } from "./hr.schema";
import { hrService } from "./hr.service";

export async function hrRouter(server: FastifyInstance) {
  server.get("/api/v1/hr/employees", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    const query = request.query as { q?: string; department?: string; status?: string };
    return reply.send(await hrService.listEmployees(request.session!, query));
  });
  server.get("/api/v1/hr/org-chart", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    return reply.send(await hrService.getOrgChart(request.session!));
  });
  server.get("/api/v1/hr/report", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    return reply.send(await hrService.getWorkforceReport(request.session!));
  });
  server.get("/api/v1/hr/directory-sync", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    return reply.send(await hrService.getDirectorySyncReport(request.session!));
  });
  server.get("/api/v1/hr/lifecycle-feed", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    return reply.send(await hrService.getLifecycleFeed(request.session!));
  });
  server.get("/api/v1/hr/readiness-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    return reply.send(await hrService.getReadinessQueue(request.session!));
  });
  server.get("/api/v1/hr/employees/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    const csv = await hrService.exportRoster(request.session!);
    return reply
      .header("content-type", "text/csv; charset=utf-8")
      .header("content-disposition", 'attachment; filename="stepup-hr-roster.csv"')
      .send(csv);
  });

  server.post("/api/v1/hr/employees", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    const parsed = createEmployeeSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid employee payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await hrService.createEmployee(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create employee.";
      return reply
        .code(message === "An employee with this email already exists in the tenant." ? 409 : 500)
        .send({ message });
    }
  });

  server.patch("/api/v1/hr/employees/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    const parsed = updateEmployeeSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid employee update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await hrService.updateEmployee(request.session!, String((request.params as { id: string }).id), parsed.data)
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update employee.";
      return reply.code(message === "Employee not found." ? 404 : 500).send({ message });
    }
  });
  server.delete("/api/v1/hr/employees/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    try {
      await hrService.deleteEmployee(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete employee.";
      return reply.code(message === "Employee not found." ? 404 : 500).send({ message });
    }
  });
}
