import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import { createReportDefinitionSchema, deliverReportRunSchema, listReportRunsQuerySchema, runReportSchema, shareReportRunSchema, updateReportDefinitionSchema, verifySharedReportSchema } from "./reports.schema";
import { reportsService } from "./reports.service";

export async function reportsRouter(server: FastifyInstance) {
  server.get("/api/v1/reports/public/:shareToken", async (request, reply) => {
    try {
        return reply.send(
          await reportsService.getPublicSharedRun(
            String((request.params as { shareToken: string }).shareToken),
            null,
            null,
            {
              ipAddress: request.ip,
              userAgent: String(request.headers["user-agent"] ?? "")
          }
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load shared report.";
      return reply.code(
          message === "Shared report not found."
            ? 404
            : message === "Shared report link has expired." || message === "Shared report link has been revoked."
              ? 410
              : message === "Shared report verification has been locked."
                ? 423
              : message === "Shared report verification required." ||
                  message === "Invalid shared report verification code." ||
                  message === "Shared report recipient domain is not allowed."
                ? 403
              : 409
      ).send({ message });
    }
  });

  server.post("/api/v1/reports/public/:shareToken/verify", async (request, reply) => {
    const parsed = verifySharedReportSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid shared report verification payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
        return reply.send(
          await reportsService.getPublicSharedRun(
            String((request.params as { shareToken: string }).shareToken),
            parsed.data.accessCode,
            parsed.data.recipientEmail,
            {
              ipAddress: request.ip,
              userAgent: String(request.headers["user-agent"] ?? "")
          }
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to verify shared report.";
      return reply.code(
          message === "Shared report not found."
            ? 404
            : message === "Shared report link has expired." || message === "Shared report link has been revoked."
              ? 410
              : message === "Shared report verification has been locked."
                ? 423
              : message === "Shared report verification required." ||
                  message === "Invalid shared report verification code." ||
                  message === "Shared report recipient email required." ||
                  message === "Shared report recipient email does not match." ||
                  message === "Shared report recipient domain is not allowed."
                ? 403
                : 409
        ).send({ message });
      }
    });

  server.post("/api/v1/reports/public/:shareToken/download", async (request, reply) => {
      const body = (request.body ?? {}) as { accessCode?: unknown; recipientEmail?: unknown };
      const accessCode =
        typeof body.accessCode === "string" && body.accessCode.trim().length
          ? body.accessCode.trim()
          : undefined;
      const recipientEmail =
        typeof body.recipientEmail === "string" && body.recipientEmail.trim().length
          ? body.recipientEmail.trim()
          : undefined;

      try {
        return reply.send(
          await reportsService.createPublicSharedDownload(
            String((request.params as { shareToken: string }).shareToken),
            accessCode,
            recipientEmail
          )
        );
      } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to prepare shared report download.";
      return reply.code(
          message === "Shared report not found."
            ? 404
            : message === "Shared report link has expired." || message === "Shared report link has been revoked."
              ? 410
              : message === "Shared report verification has been locked."
                ? 423
              : message === "Shared report verification required." ||
                  message === "Invalid shared report verification code." ||
                  message === "Shared report recipient email required." ||
                  message === "Shared report recipient email does not match." ||
                  message === "Shared report recipient domain is not allowed."
                ? 403
                : 409
        ).send({ message });
    }
  });

  server.get("/api/v1/reports/templates", async (_request, reply) => {
    return reply.send(reportsService.listTemplates());
  });

  server.get("/api/v1/reports", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await reportsService.listReports(request.session!));
  });

  server.get("/api/v1/reports/scheduler-status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(reportsService.getSchedulerStatus());
  });

  server.get("/api/v1/reports/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await reportsService.getOpsQueue(request.session!));
  });

  server.get("/api/v1/reports/:id/drilldown", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await reportsService.getReportDrilldown(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load report drilldown.";
      return reply.code(message === "Report not found." ? 404 : 400).send({ message });
    }
  });

  server.get("/api/v1/reports/runs", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = listReportRunsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid report runs query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.send(await reportsService.listRecentRuns(request.session!, parsed.data));
  });

  server.post("/api/v1/reports/sweep-due", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await reportsService.sweepDueReports(request.session!));
  });

  server.post("/api/v1/reports", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createReportDefinitionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid report definition payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await reportsService.createReportDefinition(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create report.";
      return reply.code(message.startsWith("Recipient domain policy blocked") ? 409 : 400).send({ message });
    }
  });

  server.patch("/api/v1/reports/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateReportDefinitionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid report update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await reportsService.updateReportDefinition(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update report.";
      return reply.code(
        message === "Report not found."
          ? 404
          : message.startsWith("Recipient domain policy blocked")
            ? 409
            : 400
      ).send({ message });
    }
  });

  server.post("/api/v1/reports/:id/runs", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = runReportSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid report run payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(
        await reportsService.runReport(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to run report.";
      return reply.code(message === "Report not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/reports/:id/export-now", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = runReportSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid report export payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(
        await reportsService.exportReportNow(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export report.";
      return reply.code(message === "Report not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/reports/runs/:id/retry", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.code(201).send(
        await reportsService.retryRun(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to retry report run.";
      return reply.code(message === "Report run not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/reports/runs/:id/approvals/:action/approve", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const action = String((request.params as { action: string }).action).toLowerCase();
    if (action !== "delivery" && action !== "share") {
      return reply.code(400).send({ message: "Invalid report approval action." });
    }
    try {
      return reply.send(
        await reportsService.approveRunAction(
          request.session!,
          String((request.params as { id: string }).id),
          action === "delivery" ? "DELIVERY" : "SHARE"
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to approve report run action.";
      return reply.code(message === "Report run not found." ? 404 : 400).send({ message });
    }
  });

  server.post("/api/v1/reports/runs/:id/approvals/:action/escalate", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const action = String((request.params as { action: string }).action).toLowerCase();
    if (action !== "delivery" && action !== "share") {
      return reply.code(400).send({ message: "Invalid report approval action." });
    }
    try {
      return reply.send(
        await reportsService.escalateRunActionApproval(
          request.session!,
          String((request.params as { id: string }).id),
          action === "delivery" ? "DELIVERY" : "SHARE"
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to escalate report run action.";
      return reply.code(message === "Report run not found." ? 404 : 400).send({ message });
    }
  });

  server.post("/api/v1/reports/runs/:id/deliveries/retry", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await reportsService.retryFailedDeliveries(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to retry failed report deliveries.";
      return reply.code(
        message === "Report run not found."
          ? 404
          : message === "Only completed stored report runs can retry delivery." || message === "No failed report deliveries to retry."
            ? 409
            : 400
      ).send({ message });
    }
  });

  server.post("/api/v1/reports/deliveries/:id/retry", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await reportsService.retryDelivery(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to retry report delivery.";
      return reply.code(
        message === "Report delivery not found."
          ? 404
          : message === "Only failed report deliveries can be retried individually." ||
              message === "Only completed stored report runs can retry delivery." ||
              message === "Report delivery recipient is missing."
            ? 409
            : 400
      ).send({ message });
    }
  });

  server.post("/api/v1/reports/deliveries/:id/revoke", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await reportsService.revokeDeliveryShare(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to revoke report delivery link.";
      return reply.code(
        message === "Report delivery not found."
          ? 404
          : message === "Report delivery has no active share link."
            ? 409
            : 400
      ).send({ message });
    }
  });

  server.post("/api/v1/reports/deliveries/:id/reset-verification", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await reportsService.resetDeliveryVerification(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to reset report delivery verification.";
      return reply.code(
        message === "Report delivery not found."
          ? 404
          : message === "Report delivery has no active share link."
            ? 409
            : 400
      ).send({ message });
    }
  });

  server.post("/api/v1/reports/deliveries/:id/resend-share", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await reportsService.resendDeliveryShare(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to resend report delivery share.";
      return reply.code(
        message === "Report delivery not found."
          ? 404
          : message === "Only completed stored report runs can resend recipient access." ||
              message === "Report delivery recipient is missing."
            ? 409
            : 400
      ).send({ message });
    }
  });

  server.post("/api/v1/reports/runs/:id/share", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = shareReportRunSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid report share payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await reportsService.updateRunSharing(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update report sharing.";
      return reply.code(
        message === "Report run not found."
          ? 404
          : message === "Only completed stored report runs can be shared." ||
              message.startsWith("Recipient domain policy blocked")
            ? 409
            : 400
      ).send({ message });
    }
  });

  server.post("/api/v1/reports/runs/:id/deliver", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = deliverReportRunSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid report delivery payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await reportsService.deliverRun(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to deliver report run.";
      return reply.code(
        message === "Report run not found."
          ? 404
          : message === "Only completed stored report runs can be delivered." ||
              message === "No report recipients configured." ||
              message.startsWith("Recipient domain policy blocked")
            ? 409
            : 400
      ).send({ message });
    }
  });
}
