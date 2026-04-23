import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createTimesheetPeriodSchema,
  createTimesheetEntrySchema,
  exportTimesheetQuerySchema,
  listTimesheetQuerySchema,
  queueTimesheetReminderSchema,
  syncTimesheetPeriodSchema,
  updateTimesheetPeriodStatusSchema,
  updateTimesheetStatusSchema
} from "./timesheets.schema";
import { timesheetsService } from "./timesheets.service";

export async function timesheetsRouter(server: FastifyInstance) {
  server.get("/api/v1/timesheets/entries", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = listTimesheetQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ message: "Invalid timesheet query.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await timesheetsService.listEntries(request.session!, parsed.data));
  });

  server.get("/api/v1/timesheets/report", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = listTimesheetQuerySchema.pick({ dateFrom: true, dateTo: true, scope: true, userId: true }).safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ message: "Invalid timesheet report query.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await timesheetsService.getReport(request.session!, parsed.data));
  });

  server.get("/api/v1/timesheets/review-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await timesheetsService.getReviewQueue(request.session!));
  });

  server.get("/api/v1/timesheets/periods", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await timesheetsService.listPeriods(request.session!));
  });

  server.get("/api/v1/timesheets/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportTimesheetQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ message: "Invalid timesheet export query.", errors: parsed.error.flatten().fieldErrors });
    }

    const body = await timesheetsService.exportEntries(request.session!, parsed.data);
    const extension = parsed.data.format;
    return reply
      .header("content-type", extension === "json" ? "application/json; charset=utf-8" : "text/csv; charset=utf-8")
      .header("content-disposition", `attachment; filename="stepup-timesheets.${extension}"`)
      .send(body);
  });

  server.post("/api/v1/timesheets/entries", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createTimesheetEntrySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid timesheet entry payload.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.code(201).send(await timesheetsService.createEntry(request.session!, parsed.data));
  });

  server.post("/api/v1/timesheets/periods", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createTimesheetPeriodSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid timesheet period payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await timesheetsService.createPeriod(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create timesheet period.";
      return reply.code(409).send({ message });
    }
  });

  server.put("/api/v1/timesheets/entries/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateTimesheetStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid timesheet status payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await timesheetsService.updateStatus(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update timesheet.";
      return reply.code(message === "Timesheet entry not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/timesheets/periods/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateTimesheetPeriodStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid timesheet period status payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await timesheetsService.updatePeriodStatus(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update period status.";
      return reply.code(message === "Timesheet period not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/timesheets/periods/:id/remind", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = queueTimesheetReminderSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid reminder payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await timesheetsService.queueReminder(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to queue reminder.";
      return reply.code(message === "Timesheet period not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/timesheets/periods/:id/sync", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = syncTimesheetPeriodSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid sync payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await timesheetsService.syncPeriod(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to sync timesheet period.";
      return reply.code(message === "Timesheet period not found." ? 404 : 409).send({ message });
    }
  });
}
