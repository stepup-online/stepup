import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createClinicAppointmentSchema,
  createClinicDoctorSchema,
  createClinicInvoiceSchema,
  createClinicInventorySchema,
  createClinicPatientSchema,
  exportClinicSuiteQuerySchema,
  updateClinicAppointmentSchema,
  updateClinicAppointmentStatusSchema,
  updateClinicDoctorSchema,
  updateClinicPatientSchema
} from "./clinic.schema";
import { clinicService } from "./clinic.service";

export async function clinicRouter(server: FastifyInstance) {
  server.get("/api/v1/clinic/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await clinicService.getOpsQueue(request.session!));
  });
  server.get("/api/v1/clinic/doctors", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await clinicService.listDoctors(request.session!));
  });

  server.get("/api/v1/clinic/patients", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await clinicService.listPatients(request.session!));
  });

  server.get("/api/v1/clinic/appointments", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await clinicService.listAppointments(request.session!));
  });

  server.get("/api/v1/clinic/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await clinicService.getSummary(request.session!));
  });
  server.get("/api/v1/clinic/appointments/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await clinicService.getAppointmentReadiness(request.session!, String((request.params as { id?: string }).id ?? "")));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load clinic appointment readiness.";
      return reply.code(message === "Clinic appointment not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/clinic/doctors", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createClinicDoctorSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid clinic doctor payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.code(201).send(await clinicService.createDoctor(request.session!, parsed.data));
  });

  server.post("/api/v1/clinic/patients", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createClinicPatientSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid clinic patient payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.code(201).send(await clinicService.createPatient(request.session!, parsed.data));
  });

  server.post("/api/v1/clinic/appointments", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createClinicAppointmentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid clinic appointment payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply
        .code(201)
        .send(await clinicService.createAppointment(request.session!, parsed.data));
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to create clinic appointment.";
      return reply
        .code(
          message === "Clinic doctor not found." || message === "Clinic patient not found."
            ? 404
            : 409
        )
        .send({ message });
    }
  });

  server.patch("/api/v1/clinic/appointments/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateClinicAppointmentStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid clinic appointment status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await clinicService.updateAppointmentStatus(
          request.session!,
          String((request.params as { id?: string }).id ?? ""),
          parsed.data
        )
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to update clinic appointment.";
      return reply.code(message === "Clinic appointment not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/clinic/doctors/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await clinicService.getDoctorById(request.session!, String((request.params as { id?: string }).id ?? "")));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load clinic doctor.";
      return reply.code(404).send({ message });
    }
  });
  server.get("/api/v1/clinic/patients/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await clinicService.getPatientById(request.session!, String((request.params as { id?: string }).id ?? "")));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load clinic patient.";
      return reply.code(404).send({ message });
    }
  });
  server.get("/api/v1/clinic/appointments/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await clinicService.getAppointmentById(request.session!, String((request.params as { id?: string }).id ?? "")));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load clinic appointment.";
      return reply.code(404).send({ message });
    }
  });
  server.patch("/api/v1/clinic/doctors/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateClinicDoctorSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid clinic doctor update.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await clinicService.updateDoctor(request.session!, String((request.params as { id?: string }).id ?? ""), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update clinic doctor.";
      return reply.code(message === "Clinic doctor not found." ? 404 : 409).send({ message });
    }
  });
  server.patch("/api/v1/clinic/patients/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateClinicPatientSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid clinic patient update.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await clinicService.updatePatient(request.session!, String((request.params as { id?: string }).id ?? ""), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update clinic patient.";
      return reply.code(message === "Clinic patient not found." ? 404 : 409).send({ message });
    }
  });
  server.patch("/api/v1/clinic/appointments/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateClinicAppointmentSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid clinic appointment update.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await clinicService.updateAppointment(request.session!, String((request.params as { id?: string }).id ?? ""), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update clinic appointment.";
      return reply.code(message === "Clinic appointment not found." || message === "Clinic doctor not found." || message === "Clinic patient not found." ? 404 : 409).send({ message });
    }
  });
  server.delete("/api/v1/clinic/doctors/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      await clinicService.deleteDoctor(request.session!, String((request.params as { id?: string }).id ?? ""));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete clinic doctor.";
      return reply.code(404).send({ message });
    }
  });
  server.delete("/api/v1/clinic/patients/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      await clinicService.deletePatient(request.session!, String((request.params as { id?: string }).id ?? ""));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete clinic patient.";
      return reply.code(404).send({ message });
    }
  });
  server.delete("/api/v1/clinic/appointments/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      await clinicService.deleteAppointment(request.session!, String((request.params as { id?: string }).id ?? ""));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete clinic appointment.";
      return reply.code(404).send({ message });
    }
  });
  server.post("/api/v1/clinic/doctors/:id/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.code(201).send(await clinicService.duplicateDoctor(request.session!, String((request.params as { id?: string }).id ?? "")));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate clinic doctor.";
      return reply.code(404).send({ message });
    }
  });
  server.post("/api/v1/clinic/patients/:id/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.code(201).send(await clinicService.duplicatePatient(request.session!, String((request.params as { id?: string }).id ?? "")));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate clinic patient.";
      return reply.code(404).send({ message });
    }
  });
  server.post("/api/v1/clinic/appointments/:id/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.code(201).send(await clinicService.duplicateAppointment(request.session!, String((request.params as { id?: string }).id ?? "")));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate clinic appointment.";
      return reply.code(404).send({ message });
    }
  });
  server.get("/api/v1/clinic/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportClinicSuiteQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) return reply.code(400).send({ message: "Invalid export query.", errors: parsed.error.flatten().fieldErrors });
    const exported = await clinicService.exportData(request.session!, parsed.data.format);
    reply.header("content-type", parsed.data.format === "json" ? "application/json; charset=utf-8" : "text/plain; charset=utf-8");
    reply.header("content-disposition", `attachment; filename="${exported.filename}"`);
    return reply.send(exported.payload);
  });

  server.get("/api/v1/clinic/invoices", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await clinicService.listInvoices(request.session!));
  });

  server.post("/api/v1/clinic/invoices", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createClinicInvoiceSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid clinic invoice payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await clinicService.createInvoice(request.session!, parsed.data));
  });

  server.get("/api/v1/clinic/inventory", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await clinicService.listInventory(request.session!));
  });

  server.post("/api/v1/clinic/inventory", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createClinicInventorySchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid clinic inventory payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await clinicService.createInventory(request.session!, parsed.data));
  });
}
