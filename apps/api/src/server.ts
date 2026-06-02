import { hrCoreRouter } from "./modules/hr-core/hr-core.router";
import { websiteBuilderRouter } from "./modules/website-builder/website-builder.router";
import { storeRouter } from "./modules/store/store.router";
import { bookingRouter } from "./modules/booking/booking.router";
import { hospitalRouter } from "./modules/hospital/hospital.router";
import { mcpServerRouter } from "./modules/mcp-server/mcp-server.router";
import { contractsRouter } from "./modules/contracts/contracts.router";
import { pocketRouter } from "./modules/pocket/pocket.router";
import { connectRouter } from "./modules/connect/connect.router";
import { lensRouter } from "./modules/lens/lens.router";
import { browserRouter } from "./modules/browser/browser.router";
import Fastify from "fastify";
import { env } from "./config/env";
import { atmaRouter } from "./modules/atma/atma.router";
import { analyticsRouter } from "./modules/analytics/analytics.router";
import { adminConsoleRouter } from "./modules/admin-console/admin-console.router";
import { advertiserRouter } from "./modules/advertiser/advertiser.router";
import { assistRouter } from "./modules/assist/assist.router";
import { appraisalsRouter } from "./modules/appraisals/appraisals.router";
import { attendanceRouter } from "./modules/attendance/attendance.router";
import { authRouter } from "./modules/auth/auth.router";
import { automateRouter } from "./modules/automate/automate.router";
import { bankReconRouter } from "./modules/bank-recon/bank-recon.router";
import { billingRouter } from "./modules/billing/billing.router";
import { budgetRouter } from "./modules/budget/budget.router";
import { campaignsRouter } from "./modules/campaigns/campaigns.router";
import { buildRouter } from "./modules/build/build.router";
import { caFirmRouter } from "./modules/ca-firm/ca-firm.router";
import { booksRouter } from "./modules/books/books.router";
import { calendarRouter } from "./modules/calendar/calendar.router";
import { chatRouter } from "./modules/chat/chat.router";
import { checkoutRouter } from "./modules/checkout/checkout.router";
import { clinicRouter } from "./modules/clinic/clinic.router";
import { constructionRouter } from "./modules/construction/construction.router";
import { eventsRouter } from "./modules/events/events.router";
import { deskRouter } from "./modules/desk/desk.router";
import { directoryRouter } from "./modules/directory/directory.router";
import { documentsRouter } from "./modules/documents/documents.router";
import { fieldServiceRouter } from "./modules/field-service/field-service.router";
import { filesRouter } from "./modules/files/files.router";
import { flowRouter } from "./modules/flow/flow.router";
import { gstRouter } from "./modules/gst/gst.router";
import { gstToolRouter } from "./modules/gst-tool/gst-tool.router";
import { gymRouter } from "./modules/gym/gym.router";
import { hrRouter } from "./modules/hr/hr.router";
import { hotelRouter } from "./modules/hotel/hotel.router";
import { invoicingRouter } from "./modules/invoicing/invoicing.router";
import { inventoryRouter } from "./modules/inventory/inventory.router";
import { learningRouter } from "./modules/learning/learning.router";
import { leaveRouter } from "./modules/leave/leave.router";
import { liveChatRouter } from "./modules/live-chat/live-chat.router";
import { mailRouter } from "./modules/mail/mail.router";
import { manufacturingRouter } from "./modules/manufacturing/manufacturing.router";
import { meetRouter } from "./modules/meet/meet.router";
import { mobileRouter } from "./modules/mobile/mobile.router";
import { musicRouter } from "./modules/music/music.router";
import { notificationsRouter } from "./modules/notifications/notifications.router";
import { knowledgeBaseRouter } from "./modules/knowledge-base/knowledge-base.router";
import { payrollRouter } from "./modules/payroll/payroll.router";
import { qualityRouter } from "./modules/quality/quality.router";
import { permissionsRouter } from "./modules/permissions/permissions.router";
import { platformRouter } from "./modules/platform/platform.router";
import { platformWorkflowRouter } from "./modules/platform/platform.workflow.router";
import { projectsRouter } from "./modules/projects/projects.router";
import { purchaseRouter } from "./modules/purchase/purchase.router";
import { pulseRouter } from "./modules/pulse/pulse.router";
import { realEstateRouter } from "./modules/real-estate/real-estate.router";
import { recruitRouter } from "./modules/recruit/recruit.router";
import { restaurantRouter } from "./modules/restaurant/restaurant.router";
import { realtimeRouter } from "./modules/realtime/realtime.router";
import { reportsRouter } from "./modules/reports/reports.router";
import { storageRouter } from "./modules/storage/storage.router";
import { landingPageRouter } from "./modules/landing-page/landing-page.router";
import { salonRouter } from "./modules/salon/salon.router";
import { schoolRouter } from "./modules/school/school.router";
import { searchRouter } from "./modules/search/search.router";
import { sheetRouter } from "./modules/sheet/sheet.router";
import { showRouter } from "./modules/show/show.router";
import { signRouter } from "./modules/sign/sign.router";
import { pageSenseRouter } from "./modules/page-sense/page-sense.router";
import { sitesRouter } from "./modules/sites/sites.router";
import { settingsRouter } from "./modules/settings/settings.router";
import { smsWhatsAppRouter } from "./modules/sms-whatsapp/sms-whatsapp.router";
import { socialMediaRouter } from "./modules/social-media/social-media.router";
import { spaceRouter } from "./modules/space/space.router";
import { spendRouter } from "./modules/spend/spend.router";
import { studioRouter } from "./modules/studio/studio.router";
import { webinarRouter } from "./modules/webinar/webinar.router";
import { tablesRouter } from "./modules/tables/tables.router";
import { timesheetsRouter } from "./modules/timesheets/timesheets.router";
import { todoRouter } from "./modules/todo/todo.router";
import { surveyRouter } from "./modules/survey/survey.router";
import { usersRouter } from "./modules/users/users.router";
import { verticalPacksRouter } from "./modules/vertical-packs/vertical-packs.router";
import { vaultRouter } from "./modules/vault/vault.router";
import { voiceRouter } from "./modules/voice/voice.router";
import { writerRouter } from "./modules/writer/writer.router";
import { notebookRouter } from "./modules/notebook/notebook.router";
import { agentsRouter } from "./modules/agents/agents.router";
import { skillsRouter } from "./modules/skills/skills.router";
import { registerAuth } from "./plugins/auth";
import { closeQueueResources } from "./lib/queue";
import { initializeSocket } from "./lib/socket";
import { registerOpenApi } from "./plugins/openapi";
import { registerSecurity } from "./plugins/security";
import { corsOrigins } from "./config/env";

const server = Fastify({
  logger: true,
  trustProxy: true,
  requestIdHeader: "x-request-id"
});

async function startServer() {
  server.removeContentTypeParser("application/json");
  server.addContentTypeParser(
    "application/json",
    { parseAs: "string" },
    (request, body, done) => {
      const raw = typeof body === "string" ? body : body.toString("utf8");
      request.rawBody = raw;

      try {
        const parsed = raw.trim().length ? JSON.parse(raw) : {};
        done(null, parsed);
      } catch (error) {
        done(error as Error, undefined);
      }
    }
  );

  await registerSecurity(server);
  await registerOpenApi(server);
  await registerAuth(server);
  server.setErrorHandler((error, request, reply) => {
    request.log.error(
      {
        requestId: request.id,
        method: request.method,
        url: request.url,
        error
      },
      "Unhandled API error"
    );

    if (reply.sent) {
      return;
    }

    const statusCode =
      typeof (error as { statusCode?: unknown }).statusCode === "number"
        ? Number((error as { statusCode?: unknown }).statusCode)
        : 500;

    if (statusCode >= 400 && statusCode < 500) {
      const safeMessage = error instanceof Error ? error.message : "Request failed.";
      return reply.code(statusCode).send({
        message: safeMessage,
        requestId: request.id
      });
    }

    return reply.code(500).send({
      message: "Internal server error.",
      requestId: request.id
    });
  });
  server.setNotFoundHandler((request, reply) =>
    reply.code(404).send({
      message: `Route not found: ${request.method} ${request.url}`,
      requestId: request.id
    })
  );
  server.addHook("onClose", async () => {
    await closeQueueResources();
  });
  await server.register(agentsRouter);
  await server.register(skillsRouter);
  await server.register(adminConsoleRouter);
  await server.register(advertiserRouter);
  await server.register(analyticsRouter);
  await server.register(assistRouter);
  await server.register(appraisalsRouter);
  await server.register(attendanceRouter);
  await server.register(platformRouter);
  await server.register(platformWorkflowRouter);
  await server.register(atmaRouter);
  await server.register(authRouter);
  await server.register(automateRouter);
  await server.register(bankReconRouter);
  await server.register(billingRouter);
  await server.register(budgetRouter);
  await server.register(campaignsRouter);
  await server.register(buildRouter);
  await server.register(caFirmRouter);
  await server.register(booksRouter);
  await server.register(calendarRouter);
  await server.register(chatRouter);
  await server.register(checkoutRouter);
  await server.register(clinicRouter);
  await server.register(constructionRouter);
  await server.register(eventsRouter);
  await server.register(deskRouter);
  await server.register(directoryRouter);
  await server.register(documentsRouter);
  await server.register(fieldServiceRouter);
  await server.register(filesRouter);
  await server.register(flowRouter);
  await server.register(gstRouter);
  await server.register(gstToolRouter);
  await server.register(gymRouter);
  await server.register(hrRouter);
  await server.register(hotelRouter);
  await server.register(invoicingRouter);
  await server.register(inventoryRouter);
  await server.register(knowledgeBaseRouter);
  await server.register(learningRouter);
  await server.register(leaveRouter);
  await server.register(liveChatRouter);
  await server.register(mailRouter);
  await server.register(manufacturingRouter);
  await server.register(meetRouter);
  await server.register(mobileRouter);
  await server.register(musicRouter);
  await server.register(notificationsRouter);
  await server.register(payrollRouter);
  await server.register(qualityRouter);
  await server.register(permissionsRouter);
  await server.register(pulseRouter);
  await server.register(projectsRouter);
  await server.register(purchaseRouter);
  await server.register(realtimeRouter);
  await server.register(realEstateRouter);
  await server.register(recruitRouter);
  await server.register(restaurantRouter);
  await server.register(reportsRouter);
  await server.register(searchRouter);
  await server.register(storageRouter);
  await server.register(landingPageRouter);
  await server.register(salonRouter);
  await server.register(schoolRouter);
  await server.register(sheetRouter);
  await server.register(showRouter);
  await server.register(signRouter);
  await server.register(sitesRouter);
  await server.register(pageSenseRouter);
  await server.register(settingsRouter);
  await server.register(smsWhatsAppRouter);
  await server.register(socialMediaRouter);
  await server.register(spaceRouter);
  await server.register(spendRouter);
  await server.register(studioRouter);
  await server.register(webinarRouter);
  await server.register(surveyRouter);
  await server.register(tablesRouter);
  await server.register(timesheetsRouter);
  await server.register(todoRouter);
  await server.register(usersRouter);
  await server.register(verticalPacksRouter);
  await server.register(vaultRouter);
  await server.register(voiceRouter);
  await server.register(writerRouter);
  await server.register(notebookRouter);

  try {
    await server.listen({ port: env.PORT, host: env.HOST });
    initializeSocket(server.server, corsOrigins);
    server.log.info(`StepUp API listening on http://${env.HOST}:${env.PORT}`);
  } catch (error) {
    server.log.error(error);
    process.exit(1);
  }
}

void startServer();
