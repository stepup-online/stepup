import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createSitePageSchema,
  createSiteSchema,
  duplicateSiteSchema,
  exportSitesSchema,
  previewThemeSchema,
  publicSiteFormSubmitSchema,
  reorderSectionsSchema,
  searchSitesSchema,
  siteAnalyticsSchema,
  siteRuntimeConfigSchema,
  sitesOpsQuerySchema,
  updateSitePageSchema,
  updateSiteSchema
} from "./sites.schema";
import { sitesService } from "./sites.service";
import { siteDomainVerificationSchema } from "./sites.schema";

export async function sitesRouter(server: FastifyInstance) {
  server.get("/api/v1/sites/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = sitesOpsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid sites ops query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await sitesService.getOpsQueue(request.session!, parsed.data.siteId));
  });

  server.get("/api/v1/sites", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(
      await sitesService.listSites(
        request.session!,
        typeof (request.query as { buildProjectId?: string }).buildProjectId === "string"
          ? (request.query as { buildProjectId?: string }).buildProjectId
          : undefined
      )
    );
  });

  server.get("/api/v1/sites/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await sitesService.getSite(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load site.";
      return reply.code(message === "Site not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/sites/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await sitesService.getReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load site readiness.";
      return reply.code(message === "Site not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/sites/:id/runtime", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await sitesService.getRuntimeConfig(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load site runtime config.";
      return reply.code(message === "Site not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/pages/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;

    try {
      return reply.send(
        await sitesService.getPageReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load page readiness.";
      return reply.code(message === "Site page not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/pages/:id/submissions", async (request, reply) => {
    if (!requireSession(request, reply)) return;

    try {
      return reply.send(
        await sitesService.listPageSubmissions(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load site form submissions.";
      return reply.code(message === "Site page not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/sites", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createSiteSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid site payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await sitesService.createSite(request.session!, parsed.data));
  });

  server.patch("/api/v1/sites/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateSiteSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid site update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await sitesService.updateSite(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update site.";
      return reply.code(message === "Site not found." ? 404 : 409).send({ message });
    }
  });

  server.patch("/api/v1/sites/:id/runtime", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = siteRuntimeConfigSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid site runtime payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await sitesService.updateRuntimeConfig(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update site runtime config.";
      return reply.code(message === "Site not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/sites/:id/domain/verify", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = siteDomainVerificationSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid domain payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await sitesService.verifyDomain(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data.domain
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to verify domain.";
      return reply.code(message === "Site not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/sites/:id/publish", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await sitesService.publishSite(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to publish site.";
      return reply.code(message === "Site not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/sites/:id/sync-from-build", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await sitesService.syncSiteFromBuild(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to sync site from Build.";
      return reply.code(message === "Site not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/sites/:id/pages", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createSitePageSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid site page payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await sitesService.createPage(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create site page.";
      return reply.code(message === "Site not found." ? 404 : 409).send({ message });
    }
  });

  server.patch("/api/v1/pages/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateSitePageSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid site page update.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await sitesService.updatePage(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update site page.";
      return reply.code(message === "Site page not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/sites/:id/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = duplicateSiteSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid duplicate payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await sitesService.duplicateSite(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate site.";
      return reply.code(message === "Site not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/sites/:id/preview-theme", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = previewThemeSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid theme payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await sitesService.previewTheme(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to preview theme.";
      return reply.code(message === "Site not found." ? 404 : 409).send({ message });
    }
  });

  server.patch("/api/v1/sites/:id/pages/:pageId/sections/reorder", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = reorderSectionsSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid reorder payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await sitesService.reorderSections(
          request.session!,
          String((request.params as { pageId: string }).pageId),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to reorder sections.";
      return reply.code(message === "Site page not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/sites/search", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = searchSitesSchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid search query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await sitesService.searchSites(request.session!, parsed.data));
  });

  server.get("/api/v1/sites/:id/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportSitesSchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await sitesService.exportSite(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export site.";
      return reply.code(message === "Site not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/sites/:id/analytics", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = siteAnalyticsSchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid analytics query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await sitesService.getAnalytics(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to get analytics.";
      return reply.code(message === "Site not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/public/sites/:slug", async (request, reply) => {
    try {
      return reply.send(
        await sitesService.getPublicSite(String((request.params as { slug: string }).slug))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Public site not found.";
      return reply.code(message === "Public site not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/public/sites/:slug/pages/:pageSlug/submit", async (request, reply) => {
    const parsed = publicSiteFormSubmitSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid public site form submission.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await sitesService.submitPublicForm(
          String((request.params as { slug: string }).slug),
          String((request.params as { pageSlug: string }).pageSlug),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to submit site form.";
      return reply.code(message === "Public site not found." || message === "Public site form not found." ? 404 : 409).send({ message });
    }
  });
}
