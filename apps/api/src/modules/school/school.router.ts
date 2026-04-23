import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createSchoolAttendanceSchema,
  createSchoolClassSchema,
  createSchoolInvoiceSchema,
  createSchoolInventorySchema,
  createSchoolScheduleSchema,
  createSchoolStudentSchema,
  exportSchoolSuiteQuerySchema,
  updateSchoolClassSchema,
  updateSchoolStudentSchema
} from "./school.schema";
import { schoolService } from "./school.service";

export async function schoolRouter(server: FastifyInstance) {
  server.get("/api/v1/school/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await schoolService.getOpsQueue(request.session!));
  });
  server.get("/api/v1/school/classes", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await schoolService.listClasses(request.session!));
  });
  server.get("/api/v1/school/students", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await schoolService.listStudents(request.session!));
  });
  server.get("/api/v1/school/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await schoolService.getSummary(request.session!));
  });
  server.get("/api/v1/school/students/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await schoolService.getStudentReadiness(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load school student readiness.";
      return reply.code(message === "School student not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/school/classes", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createSchoolClassSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid school class payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await schoolService.createClass(request.session!, parsed.data));
  });
  server.post("/api/v1/school/students", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createSchoolStudentSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid school student payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await schoolService.createStudent(request.session!, parsed.data));
  });
  server.post("/api/v1/school/attendance", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createSchoolAttendanceSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid school attendance payload.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.code(201).send(await schoolService.markAttendance(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to mark attendance.";
      return reply.code(message === "School student not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/school/classes/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await schoolService.getClassById(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load school class.";
      return reply.code(404).send({ message });
    }
  });
  server.get("/api/v1/school/students/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await schoolService.getStudentById(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load school student.";
      return reply.code(404).send({ message });
    }
  });
  server.patch("/api/v1/school/classes/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateSchoolClassSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid school class update.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await schoolService.updateClass(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update school class.";
      return reply.code(message === "School class not found." ? 404 : 409).send({ message });
    }
  });
  server.patch("/api/v1/school/students/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateSchoolStudentSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid school student update.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await schoolService.updateStudent(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update school student.";
      return reply.code(message === "School student not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/school/classes/:id/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.code(201).send(await schoolService.duplicateClass(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate school class.";
      return reply.code(404).send({ message });
    }
  });
  server.post("/api/v1/school/students/:id/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.code(201).send(await schoolService.duplicateStudent(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate school student.";
      return reply.code(404).send({ message });
    }
  });
  server.delete("/api/v1/school/classes/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      await schoolService.deleteClass(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete school class.";
      return reply.code(404).send({ message });
    }
  });
  server.delete("/api/v1/school/students/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      await schoolService.deleteStudent(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete school student.";
      return reply.code(404).send({ message });
    }
  });
  server.get("/api/v1/school/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportSchoolSuiteQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) return reply.code(400).send({ message: "Invalid export query.", errors: parsed.error.flatten().fieldErrors });
    const exported = await schoolService.exportData(request.session!, parsed.data.format);
    reply.header("content-type", parsed.data.format === "json" ? "application/json; charset=utf-8" : "text/plain; charset=utf-8");
    reply.header("content-disposition", `attachment; filename="${exported.filename}"`);
    return reply.send(exported.payload);
  });

  server.get("/api/v1/school/invoices", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await schoolService.listInvoices(request.session!));
  });

  server.post("/api/v1/school/invoices", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createSchoolInvoiceSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid school invoice payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await schoolService.createInvoice(request.session!, parsed.data));
  });

  server.get("/api/v1/school/inventory", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await schoolService.listInventory(request.session!));
  });

  server.post("/api/v1/school/inventory", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createSchoolInventorySchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid school inventory payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await schoolService.createInventory(request.session!, parsed.data));
  });

  server.get("/api/v1/school/schedule", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await schoolService.listSchedule(request.session!));
  });

  server.post("/api/v1/school/schedule", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createSchoolScheduleSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid school schedule payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await schoolService.createSchedule(request.session!, parsed.data));
  });
}
