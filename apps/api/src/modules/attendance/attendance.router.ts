import { UserRole } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { requireRole, requireSession } from "../../plugins/auth";
import {
  attendanceExportQuerySchema,
  createAttendanceRegularizationSchema,
  createAttendanceSchema,
  createAttendanceShiftSchema,
  updateAttendanceRegularizationSchema,
  updateAttendanceSchema
} from "./attendance.schema";
import { attendanceService } from "./attendance.service";

export async function attendanceRouter(server: FastifyInstance) {
  server.get("/api/v1/attendance/records", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    const query = request.query as { q?: string; status?: string };
    return reply.send(await attendanceService.listRecords(request.session!, query));
  });

  server.get("/api/v1/attendance/report", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    const query = request.query as { q?: string; status?: string };
    return reply.send(await attendanceService.getReport(request.session!, query));
  });

  server.get("/api/v1/attendance/exception-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    return reply.send(await attendanceService.getExceptionQueue(request.session!));
  });

  server.get("/api/v1/attendance/shifts", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    return reply.send(await attendanceService.listShifts(request.session!));
  });

  server.get("/api/v1/attendance/regularizations", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    return reply.send(await attendanceService.listRegularizations(request.session!));
  });

  server.get("/api/v1/attendance/payroll-sync", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    return reply.send(await attendanceService.getPayrollSync(request.session!));
  });

  server.get("/api/v1/attendance/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    const parsed = attendanceExportQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid attendance export query.", errors: parsed.error.flatten().fieldErrors });
    }
    const query = request.query as { q?: string; status?: string };
    const content = await attendanceService.exportRecords(request.session!, query, parsed.data);
    return reply
      .header(
        "content-type",
        parsed.data.format === "json"
          ? "application/json; charset=utf-8"
          : parsed.data.format === "csv"
            ? "text/csv; charset=utf-8"
            : "text/plain; charset=utf-8"
      )
      .header("content-disposition", `attachment; filename="stepup-attendance.${parsed.data.format}"`)
      .send(content);
  });

  server.post("/api/v1/attendance/records", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    const parsed = createAttendanceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid attendance payload.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.code(201).send(await attendanceService.createRecord(request.session!, parsed.data));
  });

  server.post("/api/v1/attendance/shifts", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    const parsed = createAttendanceShiftSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid attendance shift payload.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.code(201).send(await attendanceService.createShift(request.session!, parsed.data));
  });

  server.delete("/api/v1/attendance/shifts/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    try {
      await attendanceService.deleteShift(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete attendance shift.";
      return reply.code(message === "Attendance shift not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/attendance/regularizations", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    const parsed = createAttendanceRegularizationSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid attendance regularization payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await attendanceService.createRegularization(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create attendance regularization.";
      return reply.code(message === "Attendance record not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/attendance/regularizations/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    const parsed = updateAttendanceRegularizationSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid attendance regularization update payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await attendanceService.updateRegularization(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update attendance regularization.";
      return reply.code(message === "Attendance regularization not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/attendance/records/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    const parsed = updateAttendanceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid attendance update payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await attendanceService.updateRecord(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update attendance record.";
      return reply.code(message === "Attendance record not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/attendance/records/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    try {
      await attendanceService.deleteRecord(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete attendance record.";
      return reply.code(message === "Attendance record not found." ? 404 : 409).send({ message });
    }
  });
}
