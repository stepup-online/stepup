import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createLandingPageBlockSchema,
  createLandingPageSchema,
  exportLandingPagesQuerySchema,
  listLandingPagesQuerySchema,
  publicLandingPageAccessSchema,
  updateLandingPageSchema
} from "./landing-page.schema";
import { landingPageService } from "./landing-page.service";

export async function landingPageRouter(server: FastifyInstance) {
  server.get("/api/v1/landing-pages/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportLandingPagesQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid landing page export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await landingPageService.exportData(request.session!, parsed.data));
  });

  server.get("/api/v1/landing-pages/public/:slug", async (request, reply) => {
    const query = publicLandingPageAccessSchema.safeParse(request.query ?? {});

    if (!query.success) {
      return reply.code(400).send({
        message: "A tenant query is required to load a landing page.",
        errors: query.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await landingPageService.getPublicLandingPage(
          query.data.tenant,
          String((request.params as { slug: string }).slug)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load landing page.";
      return reply.code(message === "Tenant not found." || message === "Landing page not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/landing-pages/summary", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await landingPageService.getSummary(request.session!));
  });

  server.get("/api/v1/landing-pages", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = listLandingPagesQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid landing page query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await landingPageService.listLandingPages(request.session!, parsed.data));
  });

  server.get("/api/v1/landing-pages/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await landingPageService.getLandingPage(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load landing page.";
      return reply.code(message === "Landing page not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/landing-pages/:id/preview", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await landingPageService.getPreview(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load landing page preview.";
      return reply.code(message === "Landing page not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/landing-pages", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createLandingPageSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid landing page payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(
      await landingPageService.createLandingPage(request.session!, parsed.data)
    );
  });

  server.patch("/api/v1/landing-pages/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateLandingPageSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid landing page update.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await landingPageService.updateLandingPage(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update landing page.";
      return reply.code(message === "Landing page not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/landing-pages/:id/blocks", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createLandingPageBlockSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid landing page block payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await landingPageService.createBlock(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create landing page block.";
      return reply.code(message === "Landing page not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/landing-pages/:id/publish", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await landingPageService.publishLandingPage(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to publish landing page.";
      return reply.code(message === "Landing page not found." ? 404 : 409).send({ message });
    }
  });
}
