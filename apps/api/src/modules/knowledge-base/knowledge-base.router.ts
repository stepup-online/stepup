import { UserRole } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { requireRole, requireSession } from "../../plugins/auth";
import {
  createArticleSchema,
  exportKnowledgeBaseQuerySchema,
  knowledgeBaseOpsQueueQuerySchema,
  restoreArticleVersionSchema,
  updateHelpCenterThemeSchema,
  updateArticleSchema
} from "./knowledge-base.schema";
import { knowledgeBaseService } from "./knowledge-base.service";

export async function knowledgeBaseRouter(server: FastifyInstance) {
  server.get("/api/v1/knowledge-base/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportKnowledgeBaseQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid knowledge base export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await knowledgeBaseService.exportData(request.session!, parsed.data));
  });

  server.get("/api/v1/knowledge-base/public/articles", async (request, reply) => {
    const query = request.query as { q?: string; tenant?: string; limit?: string; category?: string };

    try {
      return reply.send(
        await knowledgeBaseService.listPublicArticles(
          query.tenant,
          query.q,
          query.limit ? Number(query.limit) : undefined,
          query.category
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load public articles.";
      return reply.code(message === "Tenant is required." || message === "Tenant not found." ? 400 : 500).send({ message });
    }
  });

  server.get("/api/v1/knowledge-base/public/articles/:slug", async (request, reply) => {
    const query = request.query as { tenant?: string };
    try {
      return reply.send(
        await knowledgeBaseService.getPublicArticleBySlug(
          query.tenant,
          String((request.params as { slug: string }).slug)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load article.";
      return reply.code(
        message === "Article not found." ? 404 : message === "Tenant is required." || message === "Tenant not found." ? 400 : 500
      ).send({ message });
    }
  });

  server.post("/api/v1/knowledge-base/public/articles/:slug/feedback", async (request, reply) => {
    const query = request.query as { tenant?: string };
    const payload = request.body as { helpful?: boolean };

    if (typeof payload?.helpful !== "boolean") {
      return reply.code(400).send({ message: "Helpful feedback value is required." });
    }

    try {
      return reply.send(
        await knowledgeBaseService.submitPublicArticleFeedback(
          query.tenant,
          String((request.params as { slug: string }).slug),
          payload.helpful
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to save feedback.";
      return reply.code(
        message === "Article not found." ? 404 : message === "Tenant is required." || message === "Tenant not found." ? 400 : 500
      ).send({ message });
    }
  });

  server.post("/api/v1/knowledge-base/public/articles/:slug/contact", async (request, reply) => {
    const query = request.query as { tenant?: string };
    const payload = request.body as {
      requesterName?: string;
      requesterEmail?: string;
      requesterPhone?: string;
      message?: string;
    };

    if (!payload?.requesterEmail || !payload?.message) {
      return reply.code(400).send({ message: "Email and message are required." });
    }

    try {
      return reply.code(201).send(
        await knowledgeBaseService.createPublicSupportRequest(
          query.tenant,
          String((request.params as { slug: string }).slug),
          {
            requesterName: payload.requesterName?.trim() || undefined,
            requesterEmail: payload.requesterEmail.trim(),
            requesterPhone: payload.requesterPhone?.trim() || undefined,
            message: payload.message.trim()
          }
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create support request.";
      return reply.code(
        message === "Article not found." ? 404 : message === "Tenant is required." || message === "Tenant not found." ? 400 : 500
      ).send({ message });
    }
  });

  server.get("/api/v1/knowledge-base/articles", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const query = request.query as { q?: string; status?: string; visibility?: string };
    return reply.send(
      await knowledgeBaseService.listArticles(request.session!, {
        query: query.q,
        status: query.status,
        visibility: query.visibility
      })
    );
  });

  server.get("/api/v1/knowledge-base/help-center-theme", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await knowledgeBaseService.getHelpCenterTheme(request.session!));
  });

  server.put("/api/v1/knowledge-base/help-center-theme", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = updateHelpCenterThemeSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid help center theme payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await knowledgeBaseService.updateHelpCenterTheme(request.session!, parsed.data));
  });

  server.get("/api/v1/knowledge-base/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = knowledgeBaseOpsQueueQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid knowledge base ops queue query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await knowledgeBaseService.getOpsQueue(request.session!, parsed.data));
  });

  server.post("/api/v1/knowledge-base/articles", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = createArticleSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid article payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await knowledgeBaseService.createArticle(request.session!, parsed.data));
  });

  server.put("/api/v1/knowledge-base/articles/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = updateArticleSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid article update.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await knowledgeBaseService.updateArticle(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update article.";
      return reply.code(message === "Article not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/knowledge-base/articles/:id/versions", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await knowledgeBaseService.listArticleVersions(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load article versions.";
      return reply.code(message === "Article not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/knowledge-base/articles/:id/restore", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = restoreArticleVersionSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid article restore payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await knowledgeBaseService.restoreArticleVersion(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to restore article version.";
      return reply.code(message === "Article version not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/knowledge-base/articles/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await knowledgeBaseService.getReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load article readiness.";
      return reply.code(message === "Article not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/knowledge-base/articles/:id/insights", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await knowledgeBaseService.getArticleInsights(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load article insights.";
      return reply.code(message === "Article not found." ? 404 : 409).send({ message });
    }
  });
}
